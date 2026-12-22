import { useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { toast } from 'react-toastify';
import Select, { SelectInstance } from 'react-select';
import { format } from 'date-fns';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowDown, faArrowUp, faTrash } from '@fortawesome/free-solid-svg-icons';
import { api } from '@/services/apiClient';
import { AuthContext } from '@/contexts/AuthContext';
import { canSSRAuth } from '@/utils/CanSSRAuth';
import CustomButton from '@/components/ui/Buttons';
import IProduto from '@/interfaces/IProduto';
import IUsuario from '@/interfaces/IUsuario';
import { fGetNumber, GetCurrencyBRL } from '@/utils/functions';
import { finalidadeKey } from '@/utils/finalidade';
import styles from './styles.module.scss';

interface Item {
    produto: IProduto
    digitada: number
    multiplicador: number
    custo: number
    salvarMultiplicador: boolean
}

const FILTROS = [
    { value: '', label: 'Todos' },
    { value: 'REVENDA', label: 'Revenda' },
    { value: 'MATERIA_PRIMA', label: 'Matéria-prima' },
];

/** Multiplicador do cadastro; sem valor vale 1. */
const multiplicadorDe = (p?: IProduto) => (p && p.multiplicadorFornecedor > 0 ? p.multiplicadorFornecedor : 1);
const numero = (n: number) => String(Math.round(n * 1000) / 1000).replace('.', ',');

export default function NovoLancamento() {
    const router = useRouter();
    const { getUser } = useContext(AuthContext);
    const [user, setUser] = useState<IUsuario>();
    const [produtos, setProdutos] = useState<IProduto[]>([]);
    const [loading, setLoading] = useState(true);
    const [isEntrada, setIsEntrada] = useState(true);
    const [referencia, setReferencia] = useState('');
    const [filtro, setFiltro] = useState('');
    const [produto, setProduto] = useState<IProduto>();
    const [quantidade, setQuantidade] = useState('');
    const [multiplicador, setMultiplicador] = useState('1');
    const [custo, setCusto] = useState('');
    const [salvarMultiplicador, setSalvarMultiplicador] = useState(true);
    const [itens, setItens] = useState<Item[]>([]);
    const [sending, setSending] = useState(false);
    const selectRef = useRef<SelectInstance<any>>(null);
    const qtdRef = useRef<HTMLInputElement>(null);
    const pendente = useRef(false);
    pendente.current = pendente.current && itens.length > 0;
    // A barra do rodapé é fixa e acompanha a área central (menu lateral aberto ou recolhido).
    const [area, setArea] = useState<HTMLDivElement | null>(null);
    const [barra, setBarra] = useState({ left: 0, width: 0 });

    useEffect(() => {
        (async () => {
            const u = await getUser();
            setUser(u);
            try {
                const { data } = await api.get<IProduto[]>(`/Estoque/List?EmpresaId=${u.empresaSelecionada}`);
                setProdutos(data);
            } catch (err: any) {
                toast.error(`Erro ao buscar produtos. ${err.response?.data || err.message}`);
            }
            setLoading(false);
        })();
    }, []);

    useEffect(() => {
        if (!area) return;
        const medir = () => {
            const r = area.getBoundingClientRect();
            setBarra({ left: r.left, width: r.width });
        };
        const observador = new ResizeObserver(medir);
        observador.observe(area);
        medir();
        return () => observador.disconnect();
    }, [area]);

    useEffect(() => {
        const aoFechar = (e: BeforeUnloadEvent) => {
            if (!pendente.current) return;
            e.preventDefault();
            e.returnValue = '';
        };
        const aoNavegar = () => {
            if (pendente.current && !window.confirm('O lançamento ainda não foi confirmado e os itens serão perdidos. Sair mesmo assim?')) {
                router.events.emit('routeChangeError');
                throw 'navegação cancelada';
            }
        };
        window.addEventListener('beforeunload', aoFechar);
        router.events.on('routeChangeStart', aoNavegar);
        return () => {
            window.removeEventListener('beforeunload', aoFechar);
            router.events.off('routeChangeStart', aoNavegar);
        };
    }, []);

    // Trocar o produto sempre recarrega multiplicador e custo do cadastro dele.
    function escolher(p?: IProduto) {
        setProduto(p);
        setMultiplicador(numero(multiplicadorDe(p)));
        setCusto(p ? (p.valorCompra || 0).toFixed(2) : '');
        setSalvarMultiplicador(true);
        if (p) setTimeout(() => qtdRef.current?.focus(), 0);
    }

    const qtd = fGetNumber(quantidade);
    const mult = fGetNumber(multiplicador) || 1;
    const custoUn = fGetNumber(custo);
    const multiplicadorMudou = !!produto && mult !== multiplicadorDe(produto);

    function adicionar() {
        if (!produto) {
            toast.error('Selecione um produto');
            selectRef.current?.focus();
            return;
        }
        if (qtd <= 0) {
            toast.error('Quantidade precisa ser maior que zero');
            qtdRef.current?.focus();
            return;
        }
        if (mult < 0 || custoUn < 0) {
            toast.error('Multiplicador e custo não podem ser negativos');
            return;
        }
        // Mais recente no topo: dá para ver o que acabou de ser lançado.
        setItens(prev => [{ produto, digitada: qtd, multiplicador: mult, custo: custoUn, salvarMultiplicador: multiplicadorMudou && salvarMultiplicador }, ...prev]);
        pendente.current = true;
        escolher(undefined);
        setQuantidade('');
        selectRef.current?.focus();
    }

    const aoEnter = (e: React.KeyboardEvent) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        adicionar();
    };

    const totalQtd = itens.reduce((s, i) => s + i.digitada * i.multiplicador, 0);
    const totalCusto = itens.reduce((s, i) => s + i.digitada * i.multiplicador * i.custo, 0);

    async function confirmar() {
        if (!user || sending || itens.length === 0) return;
        setSending(true);
        const empresa = user.empresaSelecionada;
        try {
            await api.post(`/v2/LancamentoEstoque/${empresa}/Create`, {
                id: 0,
                dataLancamento: new Date(),
                isEntrada,
                isProduto: true,
                idPedido: Math.trunc(fGetNumber(referencia)),
                empresaId: empresa,
                produtos: itens.map(i => ({
                    id: 0,
                    idLancamentoEstoqueProduto: 0,
                    lancamentoEstoqueId: 0,
                    idProduto: i.produto.idProduto,
                    produtoId: i.produto.id,
                    idMateriaPrima: 0,
                    materiaPrimaId: 0,
                    nomeProduto: i.produto.nome,
                    custoUnitario: i.custo,
                    quantidade: i.digitada * i.multiplicador,
                    dataLancamento: new Date(),
                    isEntrada,
                    empresaId: empresa,
                })),
            });
        } catch (err: any) {
            toast.error(`Erro ao criar lançamento. ${err.response?.data || err.message}`);
            setSending(false);
            return;
        }
        for (const i of itens.filter(x => x.salvarMultiplicador)) {
            try {
                await api.put(`/v2/LancamentoEstoque/${empresa}/Multiplicador/${i.produto.id}`, i.multiplicador, { headers: { 'Content-Type': 'application/json' } });
            } catch {
                toast.warning(`Lançamento feito, mas o multiplicador de ${i.produto.nome} não foi salvo.`);
            }
        }
        toast.success('Lançamento cadastrado com sucesso!');
        pendente.current = false;
        router.push('/estoqueLancamento');
    }

    const usados = new Set(itens.map(i => i.produto.id));
    const opcoes = produtos
        .filter(p => !usados.has(p.id) && (!filtro || finalidadeKey(p.finalidade) === filtro))
        .map(p => ({ value: p.id, label: `${p.cod} - ${p.nome}`, produto: p }));

    return (
        <div ref={setArea}>
            <div className={styles.container}>
                <div className={styles.header}>
                    <div>
                        <h4>Novo lançamento de estoque</h4>
                        <p>{format(new Date(), 'dd/MM/yyyy')} · o estoque só muda ao confirmar.</p>
                    </div>
                    <CustomButton typeButton="secondary" onClick={() => router.push('/estoqueLancamento')}>Voltar</CustomButton>
                </div>

                <div className={styles.topo}>
                    <div className={styles.tipo} role="group" aria-label="Tipo de lançamento">
                        <button type="button" aria-pressed={isEntrada} className={isEntrada ? styles.entrada : undefined} onClick={() => setIsEntrada(true)}>
                            <FontAwesomeIcon icon={faArrowDown} /> Entrada
                        </button>
                        <button type="button" aria-pressed={!isEntrada} className={!isEntrada ? styles.saida : undefined} onClick={() => setIsEntrada(false)}>
                            <FontAwesomeIcon icon={faArrowUp} /> Saída
                        </button>
                    </div>
                    <label className={styles.campo}>
                        Nro de referência (opcional)
                        <input inputMode="numeric" value={referencia} onChange={e => setReferencia(e.target.value.replace(/\D/g, '').slice(0, 9))} />
                    </label>
                </div>

                <div className={styles.colunas}>
                    <section className={styles.card}>
                        <h5>Adicionar item</h5>
                        <div className={styles.filtros}>
                            {FILTROS.map(f => (
                                <button key={f.value} type="button" aria-pressed={filtro === f.value} className={filtro === f.value ? styles.ativo : undefined}
                                    onClick={() => setFiltro(f.value)}>{f.label}</button>
                            ))}
                        </div>
                        <div className={styles.campo}>
                            Produto
                            <Select ref={selectRef} aria-label="Produto" isLoading={loading} options={opcoes}
                                value={produto ? { value: produto.id, label: `${produto.cod} - ${produto.nome}`, produto } : null}
                                onChange={o => escolher(o?.produto)}
                                placeholder="Busque por nome ou código" noOptionsMessage={() => 'Nenhum item encontrado'}
                                menuPortalTarget={typeof document !== 'undefined' ? document.body : undefined} menuPosition="fixed"
                                styles={{ menuPortal: base => ({ ...base, zIndex: 9999 } as any) }} />
                        </div>
                        <div className={styles.trio}>
                            <label className={styles.campo}>
                                Quantidade
                                <input ref={qtdRef} inputMode="decimal" value={quantidade} onChange={e => setQuantidade(e.target.value)} onKeyDown={aoEnter} />
                            </label>
                            <label className={styles.campo}>
                                Multiplicador
                                <input inputMode="decimal" value={multiplicador} onChange={e => setMultiplicador(e.target.value)} onKeyDown={aoEnter} onFocus={e => e.target.select()} />
                            </label>
                            <label className={styles.campo}>
                                Custo por un.
                                <input inputMode="decimal" value={custo} onChange={e => setCusto(e.target.value)} onKeyDown={aoEnter} onFocus={e => e.target.select()} />
                            </label>
                        </div>
                        {multiplicadorMudou && (
                            <label className={styles.salvar}>
                                <input type="checkbox" checked={salvarMultiplicador} onChange={e => setSalvarMultiplicador(e.target.checked)} />
                                Salvar o multiplicador {numero(mult)} no cadastro do produto
                            </label>
                        )}
                        <div className={styles.previa}>
                            {numero(qtd)} × {numero(mult)} = <b>{numero(qtd * mult)} un.</b> · {GetCurrencyBRL(qtd * mult * custoUn)}
                        </div>
                        <CustomButton typeButton="dark" onClick={adicionar}>Adicionar</CustomButton>
                    </section>

                    <section className={styles.card}>
                        <h5>Itens do lançamento ({itens.length})</h5>
                        {itens.length === 0 && <div className={styles.vazio}>Os produtos adicionados aparecem aqui.</div>}
                        {itens.map(i => (
                            <div key={i.produto.id} className={styles.item}>
                                <div className={styles.nome}>
                                    <b>{i.produto.nome}</b>
                                    <small>
                                        {numero(i.digitada)} × {numero(i.multiplicador)} = {numero(i.digitada * i.multiplicador)} un. · {GetCurrencyBRL(i.custo)} cada
                                        {i.salvarMultiplicador && ' · salva o multiplicador'}
                                    </small>
                                </div>
                                <strong>{GetCurrencyBRL(i.digitada * i.multiplicador * i.custo)}</strong>
                                <button type="button" title="Remover" onClick={() => setItens(prev => prev.filter(x => x !== i))}>
                                    <FontAwesomeIcon icon={faTrash} />
                                </button>
                            </div>
                        ))}
                    </section>
                </div>

                <div className={styles.barra} style={barra}>
                    <span><b>{itens.length}</b> item(ns) · {numero(totalQtd)} un. · <b>{GetCurrencyBRL(totalCusto)}</b></span>
                    <CustomButton typeButton="dark" loading={sending} disabled={sending || itens.length === 0} onClick={confirmar}>
                        Confirmar {isEntrada ? 'entrada' : 'saída'}
                    </CustomButton>
                </div>
            </div>
        </div>
    );
}

export const getServerSideProps = canSSRAuth(async () => ({ props: {} }));
