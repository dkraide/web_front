import { useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { toast } from 'react-toastify';
import { api } from '@/services/apiClient';
import { AuthContext } from '@/contexts/AuthContext';
import { canSSRAuth } from '@/utils/CanSSRAuth';
import Loading from '@/components/Loading';
import DetalheLancamento from '@/components/Modals/Produto/LancamentoEstoqueForm/Detalhe';
import ILancamentoEstoque from '@/interfaces/ILancamentoEstoque';

/** Lançamento já contabilizado: somente leitura. */
export default function VerLancamento() {
    const router = useRouter();
    const { getUser } = useContext(AuthContext);
    const [lancamento, setLancamento] = useState<ILancamentoEstoque>();
    const [loading, setLoading] = useState(true);
    const id = Number(router.query.id);

    useEffect(() => {
        if (!id) return;
        (async () => {
            const user = await getUser();
            try {
                const { data } = await api.get<ILancamentoEstoque>(`/v2/LancamentoEstoque/${user.empresaSelecionada}/lancamentos/${id}`);
                setLancamento(data);
            } catch (err: any) {
                toast.error(`Erro ao buscar lançamento. ${err.response?.data || err.message}`);
            }
            setLoading(false);
        })();
    }, [id]);

    return (
        <div style={{ padding: 16, maxWidth: 1100, width: '100%', margin: '0 auto' }}>
            <h4>Lançamento de estoque {id || ''}</h4>
            {loading ? <Loading /> : lancamento
                ? <DetalheLancamento lancamento={lancamento} produtos={lancamento.produtos} onClose={() => router.push('/estoqueLancamento')} />
                : <p>Lançamento não encontrado.</p>}
        </div>
    );
}

export const getServerSideProps = canSSRAuth(async () => ({ props: {} }));
