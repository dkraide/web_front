import { useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { endOfMonth, format, startOfMonth } from 'date-fns';
import { useWindowSize } from 'rooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEye, faPlus, faSearch } from '@fortawesome/free-solid-svg-icons';
import { InputGroup } from '@/components/ui/InputGroup';
import KRDTable, { KRDColumn } from '@/components/ui/KRDTable';
import DetalheConferenciaForm from '@/components/Modals/Produto/DetalheConferenciaForm';
import IConferenciaEstoque from '@/interfaces/IConferenciaEstoque';
import { useListaCrud } from '@/hooks/useListaCrud';
import { searchHelper } from '@/utils/functions';
// Mesmo cabeçalho, barra de busca e botões brancos das telas de produtos e de lançamentos.
import styles from '@/pages/estoqueLancamento/styles.module.scss';

const diferenca = (r: IConferenciaEstoque) => r.quantidadeInformada - r.quantidadeReal;

export default function ConferenciaEstoque() {
    const router = useRouter();
    const [dateIn, setDateIn] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
    const [dateFim, setDateFim] = useState(format(endOfMonth(new Date()), 'yyyy-MM-dd'));
    const [search, setSearch] = useState('');
    const [ver, setVer] = useState(0);
    const { list, loading, reload, user } = useListaCrud<IConferenciaEstoque>('/ConferenciaEstoque/List', { dataIn: dateIn, dataFim: dateFim });
    const { innerWidth } = useWindowSize();
    const mobile = !!innerWidth && innerWidth < 700;

    const filtered = useMemo(
        () => list.filter(r => !search || searchHelper(search, `${r.produto?.nome || ''} ${r.usuarioNome || ''}`)),
        [list, search]
    );
    const conferencia = list.find(c => c.id === ver);

    const botaoVer = (r: IConferenciaEstoque) => (
        <button className={styles.iconBtn} title="Ver detalhes" onClick={() => setVer(r.id)}>
            <FontAwesomeIcon icon={faEye} />
        </button>
    );

    const columns: KRDColumn<IConferenciaEstoque>[] = [
        { name: '', cell: botaoVer, width: '60px' },
        { name: 'Usuário', selector: r => r.usuarioNome || '--', sortable: true, width: '140px' },
        { name: 'Produto', selector: r => r.produto?.nome || '--', sortable: true },
        { name: 'Data', selector: r => String(r.dataConferencia), cell: r => format(new Date(r.dataConferencia), 'dd/MM/yy HH:mm'), sortable: true, width: '140px' },
        { name: 'Qte Inf.', selector: r => r.quantidadeInformada, cell: r => r.quantidadeInformada.toFixed(2), sortable: true, width: '110px' },
        { name: 'Qte Esp.', selector: r => r.quantidadeReal, cell: r => r.quantidadeReal.toFixed(2), sortable: true, width: '110px' },
        { name: 'Diferença', selector: diferenca, cell: r => diferenca(r).toFixed(2), sortable: true, width: '110px' },
    ];

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <h4 className={styles.title}>Conferência de Estoque</h4>
                <div className={styles.headerActions}>
                    <button className={styles.actionBtn} onClick={() => router.push('/estoque/conferenciaEstoque/nova')}>
                        <FontAwesomeIcon icon={faPlus} /> Nova conferência
                    </button>
                </div>
            </div>

            <div className={styles.searchBar}>
                <div className={styles.searchInput}>
                    <InputGroup title="" placeholder="Filtrar por produto ou usuário..." value={search} onChange={e => setSearch(e.target.value)} />
                </div>
                <div className={styles.filterControl}>
                    <InputGroup type="date" title="Início" value={dateIn} onChange={e => setDateIn(e.target.value)} />
                </div>
                <div className={styles.filterControl}>
                    <InputGroup type="date" title="Final" value={dateFim} onChange={e => setDateFim(e.target.value)} />
                </div>
                <button className={styles.actionBtn} style={{ height: 38 }} disabled={loading} onClick={reload}>
                    <FontAwesomeIcon icon={faSearch} /> Pesquisar
                </button>
                {!loading && <span className={styles.counter}>{filtered.length} item(ns)</span>}
            </div>

            <hr className={styles.divider} />

            {mobile ? (
                <div>
                    {!loading && filtered.length === 0 && <div className={styles.vazio}>Sem itens para serem exibidos.</div>}
                    {filtered.map(r => (
                        <div key={r.id} className={styles.item} onClick={() => setVer(r.id)}>
                            <div className={styles.itemTop}>
                                <b>{r.produto?.nome || '--'}</b>
                                <span>{r.usuarioNome || '--'}</span>
                            </div>
                            <div>Informado {r.quantidadeInformada.toFixed(2)} · Esperado {r.quantidadeReal.toFixed(2)} · Dif. <b>{diferenca(r).toFixed(2)}</b></div>
                        </div>
                    ))}
                </div>
            ) : (
                <KRDTable<IConferenciaEstoque> columns={columns} data={filtered} loading={loading} />
            )}

            {conferencia && <DetalheConferenciaForm user={user!} conferencia={conferencia} isOpen setClose={() => setVer(0)} />}
        </div>
    );
}
