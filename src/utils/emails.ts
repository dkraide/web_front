const EMAIL = /^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/;

// Aceita um ou mais e-mails separados por vírgula (ou ponto e vírgula), como no PDV desktop.
export function emailsValidos(valor: string): boolean {
    const lista = (valor || '').split(/[,;]/).map(x => x.trim()).filter(Boolean);
    return lista.length > 0 && lista.every(x => EMAIL.test(x));
}
