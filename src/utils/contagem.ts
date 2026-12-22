export interface ProdutoContagem {
    id: number
    cod: number
    nome: string
    classeMaterialId: number
    codigosBarras: string[]
    temEstoque: boolean
}

const normalizar = (s: string) =>
    (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

const semZeros = (s: string) => s.replace(/^0+(?=\d)/, '');

/** "1,5" ou "1.5" → 1.5; vazio, negativo ou texto → null. */
export function lerQuantidade(texto: string): number | null {
    const t = (texto || '').trim();
    return /^\d+([.,]\d{1,3})?$/.test(t) ? Number(t.replace(',', '.')) : null;
}

/** Todas as palavras do termo precisam aparecer no nome (ou o termo ser o começo do código). */
export function filtrarProdutos(produtos: ProdutoContagem[], termo: string) {
    const t = normalizar(termo);
    if (!t) return [];
    const palavras = t.split(' ');
    return produtos.filter(p => {
        const nome = normalizar(p.nome);
        return palavras.every(x => nome.includes(x)) || String(p.cod).startsWith(t);
    });
}

/**
 * Liga um código/nome a um produto: código de barras, código interno, nome igual e, por último,
 * o único produto que contém todas as palavras (esse volta marcado para conferir).
 */
export function acharProduto(produtos: ProdutoContagem[], cod: string, nome: string): { produto: ProdutoContagem, conferir: boolean } | null {
    const codigo = semZeros((cod || '').trim());
    if (/^\d+$/.test(codigo)) {
        const porBarras = produtos.filter(p => p.codigosBarras.includes(codigo));
        if (porBarras.length === 1) return { produto: porBarras[0], conferir: false };
        const porCod = produtos.find(p => String(p.cod) === codigo);
        if (porCod) return { produto: porCod, conferir: false };
    }
    const t = normalizar(nome);
    if (!t) return null;
    const iguais = produtos.filter(p => normalizar(p.nome) === t);
    if (iguais.length === 1) return { produto: iguais[0], conferir: false };
    const parecidos = t.length >= 4 ? filtrarProdutos(produtos, t) : [];
    return parecidos.length === 1 ? { produto: parecidos[0], conferir: true } : null;
}
