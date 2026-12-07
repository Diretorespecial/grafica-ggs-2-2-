// Catálogo: data/catalogo.json é uma cópia dos produtos do site oficial
// (preços em centavos). Para mudar um preço, edite o JSON.
//
// Os receituários controlados são agrupados num produto só, com opções de
// quantidade de blocos, e exigem os documentos da Vigilância Sanitária.

const CONTROLADOS = [
  { slug: "receituario-azul-b", nome: "Receituário Azul B", tipo: "tipo_b", skus: [1339, 1340, 1341] },
  { slug: "receituario-azul-b2", nome: "Receituário Azul B2", tipo: "tipo_b2", skus: [1334, 1337, 1338] },
  { slug: "receituario-retinoide", nome: "Receituário Retinoide", tipo: "retinoides", skus: [1393, 1396, 1397] },
  { slug: "receituario-azul-b-veterinario", nome: "Receituário Azul B Veterinário", tipo: "tipo_b", skus: [1133, 1135, 1136] },
];

const AMARELA = {
  slug: "receita-amarela",
  nome: "Receita Amarela (A) — assessoria em BH",
  tipo: "tipo_amarelo",
  foto: "assets/tipo_amarelo.png",
  categorias: ["receituarios"],
  opcoes: [{
    sku: "amarela",
    rotulo: "Assessoria",
    preco: null,
    detalhes: [
      "Exclusivo para profissionais da saúde com atuação em Belo Horizonte",
      "A GGS cuida da solicitação e da retirada do talonário na VISA-BH",
      "O prazo depende da análise da Vigilância Sanitária",
      "Valor combinado pelo WhatsApp",
    ],
  }],
};

export const MENU = [
  { slug: "controlados", nome: "Receitas controladas", icone: "℞" },
  { slug: "receituarios", nome: "Receituários médicos", icone: "🩺" },
  { slug: "formularios-tecnicos", nome: "Atestados e formulários", icone: "📋" },
  { slug: "veterinaria-petshop", nome: "Veterinária e pet", icone: "🐾" },
  { slug: "cartao-de-visita", nome: "Cartões de visita", icone: "🪪" },
  { slug: "folhetos-panfleto-flyer", nome: "Panfletos e flyers", icone: "📰" },
  { slug: "papel-timbrado", nome: "Papel timbrado", icone: "📄" },
  { slug: "igreja", nome: "Igreja", icone: "⛪" },
  { slug: "papelaria", nome: "Papelaria", icone: "✏️" },
];

export const DESTAQUES = [117, 74, 104, 120, 1369, 1546, 1414, 1281];

let cache = null;

export function carregarCatalogo() {
  cache ??= fetch("data/catalogo.json")
    .then((r) => {
      if (!r.ok) throw new Error("Catálogo indisponível");
      return r.json();
    })
    .then(montar)
    .catch((erro) => { cache = null; throw erro; });
  return cache;
}

function montar(dados) {
  const porId = new Map(dados.produtos.map((p) => [p.id, p]));
  const agrupados = new Set();

  const controlados = CONTROLADOS.map((grupo) => {
    const itens = grupo.skus.map((id) => porId.get(id)).filter(Boolean);
    itens.forEach((p) => agrupados.add(p.id));
    if (!itens.length) return null;
    return {
      slug: grupo.slug,
      nome: grupo.nome,
      tipo: grupo.tipo,
      foto: itens[0].foto,
      categorias: itens[0].categorias,
      opcoes: itens.map((p) => ({
        sku: String(p.id),
        rotulo: `${p.nome.match(/(\d+)\s*Blocos/i)?.[1] ?? ""} blocos`,
        preco: p.preco,
        detalhes: p.detalhes,
      })),
    };
  }).filter(Boolean);
  controlados.push(AMARELA);

  const comuns = dados.produtos
    .filter((p) => !agrupados.has(p.id))
    .map((p) => ({
      slug: String(p.id),
      nome: p.nome,
      tipo: null,
      foto: p.foto,
      categorias: p.categorias,
      opcoes: [{ sku: String(p.id), rotulo: "", preco: p.preco, detalhes: p.detalhes }],
    }));

  const produtos = [...controlados, ...comuns];
  const porSlug = new Map(produtos.map((p) => [p.slug, p]));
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
