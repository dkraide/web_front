import { SelectBase } from "./SelectBase";

interface selProps {
    selected: any
    setSelected: (value: number) => void
    width?: string
    title?: string
}

// CSTs de IPI aceitos nas saídas.
const opcoes = [
    { value: '50', label: '50 - Saída Tributada' },
    { value: '51', label: '51 - Saída Tributada com Alíquota Zero' },
    { value: '52', label: '52 - Saída Isenta' },
    { value: '53', label: '53 - Saída Não-Tributada' },
    { value: '54', label: '54 - Saída Imune' },
    { value: '55', label: '55 - Saída com Suspensão' },
    { value: '99', label: '99 - Outras Saídas' },
]

export default function SelectIPI({ title, width, selected, setSelected }: selProps) {
    return (
        <SelectBase maxTitleSize={60} width={width} datas={opcoes} selected={selected} title={title || 'IPI'}
            setSelected={(v: any) => { if (v) setSelected(Number(v)) }} />
    )
}
