export default interface IContador {
    cnpj: string
    email: string
    envioAutomatico: boolean
    ultimoEnvio?: {
        anoRef: number
        mesRef: number
        enviado: boolean
        quantidade: number
        dataEnvio?: string
        erro?: string
    } | null
}
