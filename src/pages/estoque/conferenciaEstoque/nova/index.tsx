import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { toast } from 'react-toastify';
import { Spinner } from 'react-bootstrap';
import { format } from 'date-fns';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faBarcode, faCamera, faChevronDown, faChevronRight, faImage, faXmark } from '@fortawesome/free-solid-svg-icons';
import { api } from '@/services/apiClient';
import { AuthContext } from '@/contexts/AuthContext';
import { canSSRAuth } from '@/utils/CanSSRAuth';
import CustomButton from '@/components/ui/Buttons';
import { SelectBase } from '@/components/Selects/SelectBase';
import IClasseMaterial from '@/interfaces/IClasseMaterial';
import IUsuario from '@/interfaces/IUsuario';
import { acharProduto, filtrarProdutos, lerQuantidade, ProdutoContagem } from '@/utils/contagem';
import styles from './styles.module.scss';

/** Leitura de foto ligada a um produto: mostra o que estava no papel. */
interface Nota {
    lido: string
    conferir?: boolean
}
/** Linha da foto que não foi ligada a nenhum produto. */
interface Pendente {
    key: string
    lido: string
    quantidade: string
}
interface Contagem {
    valores: Record<number, string>
    notas: Record<number, Nota>
    pendentes: Pendente[]
}
interface ItemFoto {
    cod: string
    nome: string
    qntd: number | null
}
type Zerar = 'nao' | 'grupos' | 'todos';

const VAZIA: Contagem = { valores: {}, notas: {}, pendentes: [] };
const formatar = (n: number) => String(Math.round(n * 1000) / 1000).replace('.', ',');
const chaveRascunho = (empresa: number) => `@web_front.conferencia.${empresa}`;
// Grupos lado a lado: cada coluna tem no mínimo esta largura (px), até o máximo de colunas.
const LARGURA_MINIMA_COLUNA = 320;
const MAXIMO_COLUNAS = 3;
const ESPACO_COLUNAS = 12;

export default function NovaConferencia() {
    const router = useRouter();
    const { getUser } = useContext(AuthContext);
    const [user, setUser] = useState<IUsuario>();
    const [produtos, setProdutos] = useState<ProdutoContagem[]>([]);
    const [classes, setClasses] = useState<IClasseMaterial[]>([]);
    const [loading, setLoading] = useState(true);
    const [contagem, setContagem] = useState<Contagem>(VAZIA);
    const [recuperado, setRecuperado] = useState('');
    const [busca, setBusca] = useState('');
    const [abertos, setAbertos] = useState<number[]>([]);
    const [revisando, setRevisando] = useState(false);
    const [zerar, setZerar] = useState<Zerar>('nao');
    const [lendo, setLendo] = useState('');
    const [sending, setSending] = useState(false);
    const buscaRef = useRef<HTMLInputElement>(null);
    const fotoRef = useRef<HTMLInputElement>(null);
    const cameraRef = useRef<HTMLInputElement>(null);
    const carregado = useRef(false);
    const { valores, notas, pendentes } = contagem;
    // Posição da área central: define quantas colunas cabem e onde fica a barra fixa do rodapé.
    const [area, setArea] = useState<HTMLDivElement | null>(null);
    const [medida, setMedida] = useState({ esquerda: 0, largura: 0, conteudo: 0 });

    useEffect(() => {
        if (!area) return;
        const medir = () => {
            const r = area.getBoundingClientRect();
            setMedida({ esquerda: r.left, largura: r.width, conteudo: (area.firstElementChild as HTMLElement).clientWidth - 32 });
        };
        const observador = new ResizeObserver(medir);
        observador.observe(area);
        medir();
        return () => observador.disconnect();
    }, [area]);

    const totalColunas = Math.max(1, Math.min(MAXIMO_COLUNAS,
        Math.floor((medida.conteudo + ESPACO_COLUNAS) / (LARGURA_MINIMA_COLUNA + ESPACO_COLUNAS))));
    const posicaoBarra = { left: medida.esquerda, width: medida.largura };

    // Colunas independentes: abrir um grupo só empurra os de baixo dele, sem deixar buraco nos vizinhos.
    function emColunas<T>(itens: T[], desenhar: (item: T) => React.ReactNode) {
        return (
            <div className={styles.colunas}>
                {Array.from({ length: totalColunas }, (_, coluna) => (
                    <div key={coluna} className={styles.coluna}>
                        {itens.filter((_, i) => i % totalColunas === coluna).map(desenhar)}
                    </div>
                ))}
            </div>
        );
    }

    useEffect(() => {
        (async () => {
            const u = await getUser();
            setUser(u);
            try {
                const [prod, cls] = await Promise.all([
                    api.get<ProdutoContagem[]>(`/ConferenciaEstoque/Produtos?EmpresaId=${u.empresaSelecionada}`),
                    api.get<IClasseMaterial[]>(`/ClasseMaterial/List?EmpresaId=${u.empresaSelecionada}`),
                ]);
                setProdutos(prod.data);
                setClasses(cls.data);
                restaurar(u.empresaSelecionada, prod.data);
                carregado.current = true;
            } catch (err: any) {
                toast.error(`Erro ao carregar produtos. ${err.response?.data || err.message}`);
            }
            setLoading(false);
        })();
    }, []);

    // A contagem fica salva no aparelho: fechar a aba ou travar o celular não perde o que foi digitado.
    function restaurar(empresa: number, lista: ProdutoContagem[]) {
        try {
            const salvo = JSON.parse(localStorage.getItem(chaveRascunho(empresa)) || 'null');
            if (!salvo) return;
            const ids = new Set(lista.map(p => p.id));
            const valores = Object.fromEntries(Object.entries(salvo.valores as Record<string, string>).filter(([id]) => ids.has(Number(id))));
            setContagem({ valores, notas: salvo.notas || {}, pendentes: salvo.pendentes || [] });
            setRecuperado(format(new Date(salvo.salvoEm), 'dd/MM/yyyy HH:mm'));
        } catch {
            localStorage.removeItem(chaveRascunho(empresa));
        }
    }

    useEffect(() => {
        if (!user || !carregado.current) return;
        const chave = chaveRascunho(user.empresaSelecionada);
        const vazia = Object.keys(valores).length === 0 && pendentes.length === 0;
        try {
            if (vazia) localStorage.removeItem(chave);
            else localStorage.setItem(chave, JSON.stringify({ ...contagem, salvoEm: new Date() }));
        } catch {
            // armazenamento cheio ou bloqueado: a contagem continua só na tela
        }
    }, [contagem]);

    const grupos = useMemo(() => {
        const nomes = new Map(classes.map(c => [c.id, c.nomeClasse]));
        const mapa = new Map<number, ProdutoContagem[]>();
        produtos.forEach(p => {
            const id = nomes.has(p.classeMaterialId) ? p.classeMaterialId : 0;
            if (!mapa.has(id)) mapa.set(id, []);
            mapa.get(id)!.push(p);
        });
        return Array.from(mapa, ([id, itens]) => ({ id, nome: nomes.get(id) || 'Sem grupo', itens }))
            .sort((a, b) => (a.id === 0 ? 1 : b.id === 0 ? -1 : a.nome.localeCompare(b.nome)));
    }, [produtos, classes]);

    const visiveis = useMemo(() => {
        if (!busca.trim()) return grupos;
        const achados = new Set(filtrarProdutos(produtos, busca).map(p => p.id));
        return grupos.map(g => ({ ...g, itens: g.itens.filter(p => achados.has(p.id)) })).filter(g => g.itens.length > 0);
    }, [grupos, produtos, busca]);

    const digitado = (id: number) => (valores[id] ?? '').trim() !== '';
    const contados = produtos.filter(p => digitado(p.id));
    const invalidos = contados.filter(p => lerQuantidade(valores[p.id]) === null);
    const gruposContados = grupos.filter(g => g.itens.some(p => digitado(p.id)));
    // Só entra quem tem saldo no sistema: zerar o que já está zerado não muda nada.
    const paraZerar = zerar === 'nao' ? [] : (zerar === 'grupos' ? gruposContados : grupos)
        .map(g => ({ ...g, itens: g.itens.filter(p => p.temEstoque && !digitado(p.id)) }))
        .filter(g => g.itens.length > 0);
    const totalZerar = paraZerar.reduce((s, g) => s + g.itens.length, 0);
    const totalEnviar = contados.length + totalZerar;

    function digitar(id: number, texto: string) {
        setContagem(c => {
            const valores = { ...c.valores, [id]: texto };
            const notas = { ...c.notas };
            if (texto === '') {
                delete valores[id];
                delete notas[id];
            }
            return { ...c, valores, notas };
        });
    }

    function irPara(p: ProdutoContagem) {
        const grupo = grupos.find(g => g.itens.some(x => x.id === p.id))!;
        setBusca('');
        setAbertos(a => a.includes(grupo.id) ? a : [...a, grupo.id]);
        setTimeout(() => {
            const campo = document.getElementById(`qtd-${p.id}`) as HTMLInputElement | null;
            campo?.scrollIntoView({ block: 'center' });
            campo?.focus();
            campo?.select();
        }, 50);
    }

    function buscar() {
        if (!busca.trim()) return;
        const exato = acharProduto(produtos, busca, busca);
        const achados = filtrarProdutos(produtos, busca);
        if (exato && !exato.conferir) irPara(exato.produto);
        else if (achados.length === 1) irPara(achados[0]);
        else if (achados.length === 0) toast.warning('Nenhum produto encontrado.');
    }

    // Enter passa para o próximo campo; no último, volta para a busca (leitor de código de barras).
    function proximo(e: React.KeyboardEvent<HTMLInputElement>) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const campos = Array.from(document.querySelectorAll<HTMLInputElement>('input[data-qtd]'));
        const seguinte = campos[campos.indexOf(e.currentTarget) + 1];
        if (seguinte) seguinte.focus();
        else buscaRef.current?.focus();
    }

    function alternar(id: number) {
        setAbertos(a => a.includes(id) ? a.filter(x => x !== id) : [...a, id]);
    }

    function somarFoto(c: Contagem, id: number, qtd: string, lido: string, conferir?: boolean): Contagem {
        const antes = (c.valores[id] ?? '').trim();
        if (!antes) {
            const valores = qtd ? { ...c.valores, [id]: qtd } : c.valores;
            return { ...c, valores, notas: { ...c.notas, [id]: { lido, conferir: conferir || !qtd } } };
        }
        // Já havia quantidade: soma e marca para o usuário conferir.
        const a = lerQuantidade(antes), b = lerQuantidade(qtd);
        const soma = a !== null && b !== null ? formatar(a + b) : antes;
        const texto = [c.notas[id]?.lido, lido].filter(Boolean).join(' + ');
        return { ...c, valores: { ...c.valores, [id]: soma }, notas: { ...c.notas, [id]: { lido: texto, conferir: true } } };
    }

    function juntarFoto(itens: ItemFoto[]) {
        setContagem(anterior => itens.reduce((c, item, i) => {
            const achado = acharProduto(produtos, item.cod, item.nome);
            const lido = [item.cod, item.nome].filter(Boolean).join(' · ');
            const qtd = item.qntd === null || item.qntd < 0 ? '' : formatar(item.qntd);
            if (achado) return somarFoto(c, achado.produto.id, qtd, lido, achado.conferir);
            return { ...c, pendentes: [...c.pendentes, { key: `${Date.now()}-${i}`, lido, quantidade: qtd }] };
        }, anterior));
    }

    function ligarPendente(p: Pendente, produtoId: number) {
        setContagem(c => somarFoto({ ...c, pendentes: c.pendentes.filter(x => x.key !== p.key) }, produtoId, p.quantidade, p.lido, !p.quantidade));
    }

    const removerPendente = (key: string) => setContagem(c => ({ ...c, pendentes: c.pendentes.filter(x => x.key !== key) }));

    async function lerFotos(e: React.ChangeEvent<HTMLInputElement>) {
        const files = Array.from(e.target.files ?? []);
        e.target.value = '';
        if (!user) return;
        for (let i = 0; i < files.length; i++) {
            setLendo(`Lendo foto ${i + 1} de ${files.length}...`);
            const form = new FormData();
            form.append('file', files[i], files[i].name);
            form.append('empresaId', String(user.empresaSelecionada));
            try {
                const { data } = await api.post<ItemFoto[]>('/ConferenciaEstoque/LerFoto', form, { headers: { 'Content-Type': 'multipart/form-data' } });
                if (data.length === 0) toast.warning(`Nenhum item encontrado em ${files[i].name}.`);
                else {
                    juntarFoto(data);
                    toast.success(`${data.length} linha(s) lidas. Revise antes de enviar.`);
                }
            } catch (err: any) {
                toast.error(`Erro ao ler ${files[i].name}. ${err.response?.data || err.message}`);
            }
        }
        setLendo('');
    }

    function limpar() {
        if (!window.confirm('Descartar toda a contagem digitada?')) return;
        setContagem(VAZIA);
        setRecuperado('');
    }

    function revisar() {
        if (pendentes.length > 0) {
            toast.error(`${pendentes.length} linha(s) da foto sem produto. Escolha o produto ou remova.`);
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }
        if (invalidos.length > 0) {
            toast.error(`Quantidade inválida em "${invalidos[0].nome}".`);
            irPara(invalidos[0]);
            return;
        }
        setRevisando(true);
        window.scrollTo(0, 0);
    }

    async function enviar() {
        if (!user || sending || totalEnviar === 0) return;
        const itens = [
            ...contados.map(p => ({ produtoId: p.id, quantidade: lerQuantidade(valores[p.id])! })),
            ...paraZerar.flatMap(g => g.itens.map(p => ({ produtoId: p.id, quantidade: 0 }))),
        ];
        let msg = `Enviar a conferência de ${contados.length} produto(s) contado(s)?`;
        if (totalZerar > 0) msg += `\n\nATENÇÃO: mais ${totalZerar} produto(s) não digitados terão o estoque ZERADO.`;
        if (!window.confirm(msg)) return;

        setSending(true);
        try {
            const { data } = await api.post<{ total: number, ajustados: number }>('/ConferenciaEstoque/Enviar', { empresaId: user.empresaSelecionada, itens });
            toast.success(`Conferência enviada: ${data.total} produto(s), ${data.ajustados} com estoque ajustado.`);
            carregado.current = false;
            localStorage.removeItem(chaveRascunho(user.empresaSelecionada));
            router.push('/estoque/conferenciaEstoque');
        } catch (err: any) {
            toast.error(`Erro ao enviar. ${err.response?.data || err.message}`);
            setSending(false);
        }
    }

    const opcoes = produtos.map(p => ({ value: p.id, label: `${p.cod} - ${p.nome}` }));

    if (revisando) {
        return (
            <div ref={setArea}>
            <div className={styles.container}>
                <div className={styles.header}>
                    <div>
                        <h4>Revisar e enviar</h4>
                        <p>Confira antes de gravar. O estoque que divergir da contagem será ajustado.</p>
                    </div>
                    <CustomButton typeButton="secondary" onClick={() => setRevisando(false)}>
                        <FontAwesomeIcon icon={faArrowLeft} /> Continuar contando
                    </CustomButton>
                </div>

                <div className={styles.alerta} role="alert">
                    <b>Use a conferência somente com a loja fechada e sem vendas.</b>
                    <div>
                        Se houver venda durante a contagem, o estoque baixa enquanto você conta. Ao enviar, a quantidade
                        digitada substitui o estoque e pode deixá-lo errado.
                    </div>
                </div>

                <label className={styles.zerar}>
                    <span>Zerar os produtos não digitados?</span>
                    <select value={zerar} onChange={e => setZerar(e.target.value as Zerar)}>
                        <option value="nao">Não, manter como estão</option>
                        <option value="grupos">Sim, só nos grupos que contei</option>
                        <option value="todos">Sim, em todos os grupos</option>
                    </select>
                </label>

                {totalZerar > 0 && (
                    <div className={styles.alerta}>
                        <b>{totalZerar} produto(s) com estoque no sistema serão zerados.</b>
                        {paraZerar.map(g => (
                            <details key={g.id}>
                                <summary>{g.nome}: {g.itens.length}</summary>
                                <ul>{g.itens.map(p => <li key={p.id}>{p.cod} - {p.nome}</li>)}</ul>
                            </details>
                        ))}
                    </div>
                )}
                {zerar !== 'nao' && totalZerar === 0 && <div className={styles.aviso}>Nenhum produto a zerar.</div>}

                {contados.length === 0 && <div className={styles.aviso}>Nenhum produto foi digitado.</div>}
                {emColunas(gruposContados, g => (
                    <section key={g.id} className={styles.grupo}>
                        <div className={styles.grupoTitulo}><b>{g.nome}</b></div>
                        {g.itens.filter(p => digitado(p.id)).map(p => (
                            <div key={p.id} className={styles.linha}>
                                <div className={styles.nome}><b>{p.nome}</b><small>Cód. {p.cod}</small></div>
                                <strong>{valores[p.id]}</strong>
                            </div>
                        ))}
                    </section>
                ))}

                <div className={styles.barra} style={posicaoBarra}>
                    <span><b>{contados.length}</b> contado(s){totalZerar > 0 && <> · <b>{totalZerar}</b> a zerar</>}</span>
                    <CustomButton typeButton="dark" loading={sending} disabled={sending || totalEnviar === 0} onClick={enviar}>Enviar conferência</CustomButton>
                </div>
            </div>
            </div>
        );
    }

    return (
        <div ref={setArea}>
        <div className={styles.container}>
            <div className={styles.header}>
                <div>
                    <h4>Nova conferência de estoque</h4>
                    <p>Digite a quantidade contada. Nada é gravado até você revisar e enviar.</p>
                </div>
                <CustomButton typeButton="secondary" onClick={() => router.push('/estoque/conferenciaEstoque')}>Voltar</CustomButton>
            </div>

            <div className={styles.ferramentas}>
                <div className={styles.busca}>
                    <FontAwesomeIcon icon={faBarcode} />
                    <input ref={buscaRef} autoFocus value={busca} disabled={loading} aria-label="Buscar produto"
                        placeholder="Código de barras ou nome"
                        onChange={e => setBusca(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); buscar(); } }} />
                </div>
                <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={lerFotos} />
                <input ref={fotoRef} type="file" accept="image/*" multiple hidden onChange={lerFotos} />
                <CustomButton typeButton="dark" onClick={() => cameraRef.current?.click()} disabled={loading || !!lendo}>
                    <FontAwesomeIcon icon={faCamera} /> Tirar foto (IA)
                </CustomButton>
                <CustomButton typeButton="dark" onClick={() => fotoRef.current?.click()} disabled={loading || !!lendo}>
                    <FontAwesomeIcon icon={faImage} /> Importar foto (IA)
                </CustomButton>
            </div>
            {lendo && <div className={styles.aviso}><Spinner animation="border" size="sm" /> {lendo}</div>}

            {recuperado && (
                <div className={styles.aviso}>
                    Recuperamos a contagem salva neste aparelho em {recuperado}. Se o estoque mudou desde então, confira de novo.
                    <button type="button" onClick={limpar}>Descartar</button>
                </div>
            )}

            {pendentes.length > 0 && (
                <div className={styles.pendentes}>
                    <b>Da foto, sem produto identificado ({pendentes.length})</b>
                    {pendentes.map(p => (
                        <div key={p.key} className={styles.pendente}>
                            <span>{p.lido} {p.quantidade && <>· qtd {p.quantidade}</>}</span>
                            <div><SelectBase title="Produto" selected="" datas={opcoes} setSelected={v => ligarPendente(p, Number(v))} /></div>
                            <button type="button" title="Remover" onClick={() => removerPendente(p.key)}><FontAwesomeIcon icon={faXmark} /></button>
                        </div>
                    ))}
                </div>
            )}

            {loading && <div className={styles.vazio}><Spinner animation="border" /></div>}
            {!loading && visiveis.length === 0 && <div className={styles.vazio}>Nenhum produto encontrado.</div>}

            {emColunas(visiveis, g => {
                const aberto = !!busca.trim() || abertos.includes(g.id);
                const completo = grupos.find(x => x.id === g.id)!.itens;
                const feitos = completo.filter(p => digitado(p.id)).length;
                return (
                    <section key={g.id} className={styles.grupo}>
                        <button type="button" className={styles.grupoTitulo} aria-expanded={aberto} onClick={() => alternar(g.id)}>
                            <FontAwesomeIcon icon={aberto ? faChevronDown : faChevronRight} />
                            <b>{g.nome}</b>
                            <span className={feitos ? styles.contadorAtivo : styles.contador}>{feitos}/{completo.length}</span>
                            <i style={{ width: `${(feitos / completo.length) * 100}%` }} />
                        </button>
                        {aberto && g.itens.map(p => {
                            const texto = valores[p.id] ?? '';
                            const nota = notas[p.id];
                            const invalido = texto.trim() !== '' && lerQuantidade(texto) === null;
                            return (
                                <label key={p.id} className={nota?.conferir ? styles.linhaConferir : digitado(p.id) ? styles.linhaContada : styles.linha}>
                                    <div className={styles.nome}>
                                        <b>{p.nome}</b>
                                        <small>Cód. {p.cod}</small>
                                        {nota && <small>Na foto: {nota.lido}{nota.conferir ? ' (confira)' : ''}</small>}
                                    </div>
                                    <input id={`qtd-${p.id}`} data-qtd className={invalido ? styles.invalido : undefined} inputMode="decimal"
                                        placeholder="—" value={texto} onChange={e => digitar(p.id, e.target.value)} onKeyDown={proximo} />
                                </label>
                            );
                        })}
                    </section>
                );
            })}

            {!loading && (
                <div className={styles.barra} style={posicaoBarra}>
                    <span>
                        <b>{contados.length}</b> de {produtos.length} contado(s)
                        {(contados.length > 0 || pendentes.length > 0) && <button type="button" onClick={limpar}>Limpar</button>}
                    </span>
                    <CustomButton typeButton="dark" disabled={!!lendo || (contados.length === 0 && pendentes.length === 0)} onClick={revisar}>
                        Revisar e enviar
                    </CustomButton>
                </div>
            )}
        </div>
        </div>
    );
}

export const getServerSideProps = canSSRAuth(async () => ({ props: {} }));
