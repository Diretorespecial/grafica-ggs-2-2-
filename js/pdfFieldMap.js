// Mapa dos campos do AcroForm do template oficial (templates/autorizacao-2026.pdf).
// Conferido VISUALMENTE no PDF renderizado — atenção: as dicas internas (/TU) do
// próprio PDF estão erradas em Cidade/Bairro, então não confie nelas.

// Seção 1 — dados do(a) requisitante.
export const PROFISSIONAL_FIELDS = {
  nome: "2",
  nomeSocial: "3",
  crm: "4",
  especialidade: "5",
  telefone: "6",
  rua: "7",
  numero: "8",
  complemento: "9",
  cidade: "10",
  bairro: "11",
  cep: "12",
};

// Seção 2 — estabelecimento ou instituição (só Pessoa Jurídica).
export const ESTABELECIMENTO_FIELDS = {
  razaoSocial: "13",
  cnpj: "14",
  rua: "15",
  numero: "16",
  complemento: "17",
  cidade: "18",
  bairro: "19",
  cep: "20",
  crm: "21",
  especialidade: "22",
  telefone: "23",
};

// Topo — "será impressa em nome": [0] profissional, [1] estabelecimento.
export const TITULAR_FIELD = "1";

// Seção 4 — data e registro de quem assina (o requisitante).
export const SIGNATURE_FIELDS = { data: "36", crm: "37" };

// Nunca preencher: tudo da seção 3 ("preenchimento EXCLUSIVO da Vigilância
// Sanitária" — inclusive os quadrinhos de tipo de receita e a numeração), a data
// da VISA na seção 4 e os botões do próprio PDF.
export const NEVER_FILL = [
  "24a", "24", "28", "32",
  "26a", "27a", "26", "27", "30", "31", "34", "35",
  "38",
  "LIMPAR", "IMPRIMIR",
];
