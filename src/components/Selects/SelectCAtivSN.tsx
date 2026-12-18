import SelectLista from "./SelectLista";

interface selProps {
    selected: string | null | undefined
    setSelected: (value: string | null) => void
    width?: string
    title?: string
}

// NT 2026.005 (I17d): atividade do Simples Nacional. Vazio = não informado.
const OPCOES = [
    { value: '', label: '(não informado)' },
    { value: '01', label: '01 - Revenda / industrializados (Anexo I)' },
    { value: '02', label: '02 - Demais bens materiais sem ICMS (Anexo I)' },
    { value: '03', label: '03 - Industrializ. incentivada ZFM (Anexo II)' },
    { value: '04', label: '04 - Demais bens ZFM sem ICMS (Anexo II)' },
    { value: '90', label: '90 - Operações não tributáveis' },
];

export default function SelectCAtivSN({ selected, setSelected, width, title }: selProps) {
    return (
        <SelectLista
            maxTitleSize={70}
            width={width}
            options={OPCOES}
            selected={selected}
            title={title || 'Atividade do Simples (cAtivSN)'}
            setSelected={(v) => setSelected(v || null)}
        />
    )
}
