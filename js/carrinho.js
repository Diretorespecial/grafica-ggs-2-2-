// Carrinho guardado no navegador: só SKU e quantidade. Preço e nome sempre
// vêm do catálogo na hora de mostrar.
const CHAVE = "ggs_carrinho";

function ler() {
  try {
    const itens = JSON.parse(localStorage.getItem(CHAVE));
    return Array.isArray(itens) ? itens : [];
  } catch {
    return [];
  }
}

function gravar(itens) {
  localStorage.setItem(CHAVE, JSON.stringify(itens));
  document.dispatchEvent(new CustomEvent("carrinho"));
}

export const totalDeItens = () => ler().reduce((s, i) => s + i.qtd, 0);

export function adicionar(sku, qtd = 1) {
  const itens = ler();
  const existente = itens.find((i) => i.sku === sku);
  if (existente) existente.qtd = Math.min(99, existente.qtd + qtd);
  else itens.push({ sku, qtd });
  gravar(itens);
}

export function mudarQuantidade(sku, qtd) {
  gravar(ler().map((i) => (i.sku === sku ? { ...i, qtd: Math.max(1, Math.min(99, qtd)) } : i)));
}

export const remover = (sku) => gravar(ler().filter((i) => i.sku !== sku));
export const esvaziar = () => gravar([]);

/** Itens do carrinho já ligados ao catálogo (ignora SKU que não existe mais). */
export function resumo(catalogo) {
  const linhas = ler()
    .map(({ sku, qtd }) => {
      const achado = catalogo.porSku.get(sku);
      return achado && { sku, qtd, ...achado };
    })
    .filter(Boolean);

  return {
    linhas,
    total: linhas.reduce((s, l) => s + (l.opcao.preco ?? 0) * l.qtd, 0),
    temSobConsulta: linhas.some((l) => l.opcao.preco === null),
    tipos: [...new Set(linhas.map((l) => l.produto.tipo).filter(Boolean))],
  };
}
