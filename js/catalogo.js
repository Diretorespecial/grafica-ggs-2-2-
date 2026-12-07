// Catálogo: data/catalogo.json é a cópia dos produtos do site oficial e
// data/tabela.json é a tabela de preços da gráfica, que vale por cima dela.
// Para mudar um preço, edite a tabela (valores em centavos).
//
// Os produtos da tabela têm opções de quantidade. Os que têm "tipo" são
// receituários controlados e exigem os documentos da Vigilância Sanitária.

export const MENU = [
  { slug: "controlados", nome: "Receitas controladas" },
  { slug: "receituarios", nome: "Receituários médicos" },
  { slug: "formularios-tecnicos", nome: "Atestados e formulários" },
  { slug: "veterinaria-petshop", nome: "Veterinária e pet" },
  { slug: "cartao-de-visita", nome: "Cartões de visita" },
  { slug: "folhetos-panfleto-flyer", nome: "Panfletos e flyers" },
  { slug: "papel-timbrado", nome: "Papel timbrado" },
  { slug: "igreja", nome: "Igreja" },
  { slug: "papelaria", nome: "Papelaria" },
];

export const DESTAQUES = [117, 74, 104, 120, 1369, 1546, 1414, 1281];

let cache = null;

const ler = (arquivo) =>
  fetch(arquivo).then((r) => {
    if (!r.ok) throw new Error("Catálogo indisponível");
    return r.json();
  });

export function carregarCatalogo() {
  cache ??= Promise.all([ler("data/catalogo.json"), ler("data/tabela.json")])
    .then(([site, tabela]) => montar(site, tabela))
    .catch((erro) => { cache = null; throw erro; });
  return cache;
}

const QUANTIDADE = /\b\d+\s*(blocos?|unidades)\b/i;

/** Características de uma opção; quantidades novas reaproveitam as do modelo. */
function detalhesDa(grupo, opcao, item, modelo) {
  let lista = grupo.detalhes ?? item?.detalhes ?? modelo?.detalhes ?? [];
  if (grupo.detalhes || !item) {
    lista = lista.map((d) => d.replace(QUANTIDADE, opcao.rotulo));
    if (!lista.some((d) => d.includes(opcao.rotulo))) lista = [`Quantidade: ${opcao.rotulo}`, ...lista];
  }
  return lista.filter((d) => !/sob consulta/i.test(d));
}

function montar(dados, tabela) {
  const porId = new Map(dados.produtos.map((p) => [p.id, p]));
  const substituidos = new Map(); // id do site -> produto da tabela

  const daTabela = tabela.produtos.map((grupo) => {
    const modelo = porId.get(grupo.modelo ?? grupo.opcoes.find((o) => porId.has(o.id))?.id);
    const produto = {
      slug: grupo.slug,
      nome: grupo.nome,
      tipo: grupo.tipo ?? null,
      foto: grupo.foto ?? modelo?.foto,
      categorias: grupo.categorias ?? modelo?.categorias ?? [],
      opcoes: grupo.opcoes.map((o) => {
        const item = porId.get(o.id);
        return {
          sku: o.id ? String(o.id) : `${grupo.slug}:${o.rotulo.replace(/\s+/g, "-")}`,
          rotulo: o.rotulo,
          preco: o.preco ?? (item?.preco || null),
          detalhes: detalhesDa(grupo, o, item, modelo),
        };
      }),
    };
    [grupo.modelo, ...(grupo.ocultar ?? []), ...grupo.opcoes.map((o) => o.id)]
      .filter(Boolean)
      .forEach((id) => substituidos.set(id, produto));
    return produto;
  });

  const doSite = dados.produtos
    .filter((p) => !substituidos.has(p.id))
    .map((p) => ({
      slug: String(p.id),
      nome: p.nome,
      tipo: null,
      foto: p.foto,
      categorias: p.categorias,
      // Preço zero no site oficial quer dizer "sob consulta".
      opcoes: [{ sku: String(p.id), rotulo: "", preco: p.preco || null, detalhes: p.detalhes }],
    }));

  const produtos = [...daTabela, ...doSite];
  const porSlug = new Map(produtos.map((p) => [p.slug, p]));
  substituidos.forEach((produto, id) => porSlug.set(String(id), produto)); // links antigos
  const porSku = new Map();
  produtos.forEach((p) => p.opcoes.forEach((o) => porSku.set(o.sku, { produto: p, opcao: o })));

  return { produtos, porSlug, porSku };
}

export const menorPreco = (produto) => {
  const precos = produto.opcoes.map((o) => o.preco).filter((v) => v !== null);
  return precos.length ? Math.min(...precos) : null;
};

export const daCategoria = (produtos, slug) =>
  slug === "controlados"
    ? produtos.filter((p) => p.tipo)
    : produtos.filter((p) => p.categorias.includes(slug));

const normalizar = (t) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function buscar(produtos, termo) {
  const palavras = normalizar(termo).split(/\s+/).filter(Boolean);
  return produtos.filter((p) => {
    const texto = normalizar(`${p.nome} ${p.opcoes.flatMap((o) => o.detalhes).join(" ")}`);
    return palavras.every((palavra) => texto.includes(palavra));
  });
}
