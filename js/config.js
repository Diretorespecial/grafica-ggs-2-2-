// Dados da loja — mude aqui.
export const LOJA = {
  nome: "Gráfica GGS",
  whatsapp: "5531987435878",
  whatsappExibicao: "(31) 98743-5878",
  telefone: "(31) 3433-5696",
  endereco: "Rua Dr. Benedito Xavier, 1275 – Belo Horizonte/MG – CEP 31810-540",
  cnpj: "13.641.389/0001-04",
  site: "https://www.graficaggs.com.br",
};

export const linkWhatsApp = (texto) =>
  `https://wa.me/${LOJA.whatsapp}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
