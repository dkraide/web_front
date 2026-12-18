import { SelectBase } from "./SelectBase";

interface opcao {
    value: string
    label: string
}

interface selProps {
    options: opcao[]
    // '' ou null/undefined = opção vazia (se existir em options com value '')
    selected: string | number | null | undefined
    setSelected: (value: string) => void
    width?: string
    title: string
    maxTitleSize?: number
}

// Select genérico para listas fixas pequenas (mesmo visual dos demais Select*).
export default function SelectLista({ options, selected, setSelected, width, title, maxTitleSize }: selProps) {
    return (
        <SelectBase
            maxTitleSize={maxTitleSize}
            width={width}
            datas={options}
            selected={selected === null || selected === undefined ? '' : String(selected)}
            title={title}
            setSelected={(v: any) => setSelected(v)}
        />
    )
}
