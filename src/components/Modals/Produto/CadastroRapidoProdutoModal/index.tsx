import { useContext, useEffect, useState } from 'react';
import { Modal, Button, Spinner, Form } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { AxiosResponse } from 'axios';
import { api } from '@/services/apiClient';
import { AuthContext } from '@/contexts/AuthContext';
import IProduto from '@/interfaces/IProduto';
import SelectTributacao from '@/components/Selects/SelectTributacao';
import SelectClasseMaterial from '@/components/Selects/SelectClasseMaterial';

interface Props {
  show: boolean;
  nome: string;
  valorCompra: number;
  codigoFornecedor?: string;
  multiplicador?: number;
  onClose: () => void;
  onCreated: (produto: IProduto) => void;
}

/** Cadastro mínimo de produto (usado para itens lidos pela IA que não existem no sistema). */
export default function CadastroRapidoProdutoModal({
  show,
  nome: nomeInicial,
  valorCompra: valorInicial,
  codigoFornecedor,
  multiplicador,
  onClose,
  onCreated,
}: Props) {
  const { getUser } = useContext(AuthContext);
  const [cod, setCod] = useState('');
  const [nome, setNome] = useState('');
  const [valorCompra, setValorCompra] = useState(0);
  const [tributacao, setTributacao] = useState<any>(null);
  const [classe, setClasse] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!show) return;
    setNome(nomeInicial ?? '');
    setValorCompra(valorInicial ?? 0);
    setTributacao(null);
    setClasse(null);
    setCod('');
    getUser().then((u) =>
      api
        .get(`/Produto/NextCod?empresaId=${u.empresaSelecionada}`)
        .then(({ data }: AxiosResponse<number>) => setCod(String(data)))
        .catch((err) => toast.error(`Erro ao buscar código. ${err.message}`))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);

  async function salvar() {
    if (!Number(cod)) return toast.error('Código é obrigatório.');
    if (!nome.trim()) return toast.error('Nome é obrigatório.');
    if (!tributacao?.id) return toast.error('Tributação é obrigatória.');
    if (!classe?.id) return toast.error('Classe de material é obrigatória.');

    setSaving(true);
    try {
      const u = await getUser();
      const cProd = (codigoFornecedor ?? '').trim();
      const body = {
        tipo: 'SIMPLES',
        cod,
        nome: nome.trim(),
        status: true,
        valorCompra,
        valor: valorCompra,
        unidadeCompra: 'UN',
        quantidade: 0,
        quantidadeMinima: 0,
        bloqueiaEstoque: false,
        isAlcoholic: false,
        visivelMenu: true,
        posicao: 0,
        multiplicadorFornecedor: multiplicador || 1,
        codigoFornecedor: cProd && cProd !== '0' ? cProd : '',
        tributacaoId: tributacao.id,
        idTributacao: tributacao.idTributacao,
        classeMaterialId: classe.id,
        idClasseMaterial: classe.idClasseMaterial,
        empresaId: u.empresaSelecionada,
      };
      const { data } = await api.post(`/v2/Produto?empresaId=${u.empresaSelecionada}`, body);
      toast.success('Produto cadastrado!');
      onCreated({ ...body, ...data } as unknown as IProduto);
    } catch (err: any) {
      const d = err?.response?.data;
      const detalhe = d?.message || d?.erro || d?.title || (typeof d === 'string' ? d : '') || err?.message;
      toast.error(`Erro ao cadastrar produto. ${detalhe ?? ''}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal show={show} onHide={onClose} centered>
      <Modal.Header closeButton>
        <Modal.Title>Cadastrar item</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Form.Group className="mb-2">
          <Form.Label>Código</Form.Label>
          <Form.Control type="number" value={cod} onChange={(e) => setCod(e.target.value)} />
        </Form.Group>
        <Form.Group className="mb-2">
          <Form.Label>Nome</Form.Label>
          <Form.Control value={nome} onChange={(e) => setNome(e.target.value)} />
        </Form.Group>
        <Form.Group className="mb-2">
          <Form.Label>Valor de compra / venda</Form.Label>
          <Form.Control
            type="number"
            step="0.01"
            value={valorCompra}
            onChange={(e) => setValorCompra(parseFloat(e.target.value.replace(',', '.')) || 0)}
          />
        </Form.Group>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <SelectTributacao
            width="100%"
            selected={tributacao?.id ?? 0}
            setSelected={(v) => setTributacao(v)}
          />
          <SelectClasseMaterial
            width="100%"
            selected={classe?.id ?? 0}
            setSelected={(v) => setClasse(v)}
          />
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          Cancelar
        </Button>
        <Button onClick={salvar} disabled={saving}>
          {saving ? <Spinner animation="border" size="sm" /> : 'Cadastrar'}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
