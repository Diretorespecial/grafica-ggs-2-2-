// Procuração e prévia do receituário (texto sobre os modelos em assets/, nas
// mesmas posições do sistema original) + geração do conjunto de documentos.
import { fillAuthorizationPdf } from "./pdfAuthorizationService.js";

const LIMITE_BYTES = 620_000; // vira ~830 mil caracteres em base64 (regra: < 900 mil)

const MODELOS_RECEITUARIO = {
  tipo_amarelo: "assets/tipo_amarelo.png",
  tipo_b: "assets/tipo_b.png",
  tipo_b2: "assets/tipo_b2.png",
  retinoides: "assets/retinoides.png",
};

function carregarImagem(src) {
  return new Promise((ok, falha) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => falha(new Error(`Não foi possível carregar ${src}`));
    img.src = src;
  });
}

async function telaCom(src) {
  const img = await carregarImagem(src);
  const tela = document.createElement("canvas");
  tela.width = img.width;
  tela.height = img.height;
  tela.getContext("2d").drawImage(img, 0, 0);
  return tela;
}

function escrever(ctx, texto, x, y, larguraMaxima) {
  if (texto) ctx.fillText(texto, x, y, larguraMaxima);
}

export async function desenharReceituario(tipo, d) {
  const tela = await telaCom(MODELOS_RECEITUARIO[tipo]);
  const ctx = tela.getContext("2d");
  const amarelo = tipo === "tipo_amarelo";
  const x = amarelo ? 1385 : 1736;
  ctx.fillStyle = "#000";
  ctx.textAlign = "center";

  const linhas = amarelo
    ? [["50px 'Times New Roman'", d.nome, 160], ["bold 30px Arial", d.especialidade, 200], ["bold 30px Arial", d.crm, 232],
       ["bold 25px Arial", d.endereco, 255], ["bold 25px Arial", d.contato, 275]]
    : [["60px 'Times New Roman'", d.nome, 160], ["bold 35px Arial", d.especialidade, 200], ["bold 35px Arial", d.crm, 240],
       ["bold 30px Arial", d.endereco, 320], ["bold 30px Arial", d.contato, 350]];

  linhas.forEach(([fonte, texto, y]) => {
    ctx.font = fonte;
    escrever(ctx, texto, x, y, 720);
  });
  return tela;
}

/** @param {"procuracao"|"procuracao_a"} modelo */
export async function gerarProcuracao(modelo, d) {
  const tela = await telaCom(`assets/${modelo}.png`);
  const ctx = tela.getContext("2d");
  const hoje = d.data ?? new Date();
  const dia = String(hoje.getDate()).padStart(2, "0");
  const mes = hoje.toLocaleString("pt-BR", { month: "long" });
  const ruaNumero = [d.rua, d.numero, d.complemento].filter(Boolean).join(", ");
  const fonte = (px) => { ctx.font = `bold ${px}px Arial`; };
  ctx.fillStyle = "#000";

  if (modelo === "procuracao_a") {
    fonte(40);
    escrever(ctx, d.nome, 650, 820, 1700);
    fonte(35);
    escrever(ctx, d.rg, 1000, 900, 700);
    escrever(ctx, d.cpf, 100, 980, 850);
    escrever(ctx, `${ruaNumero} - ${d.bairro}`, 100, 1090, 1500);
    escrever(ctx, d.cidade, 1700, 1090, 620);
    escrever(ctx, d.estado, 300, 1190, 300);
    escrever(ctx, d.cidade, 1200, 1840, 420);
    escrever(ctx, dia, 1680, 1840);
    escrever(ctx, mes, 1870, 1840, 220);
    escrever(ctx, String(hoje.getFullYear()), 2200, 1843);
  } else {
    // Este modelo já traz "Belo Horizonte" e o ano impressos.
    fonte(40);
    escrever(ctx, d.nome, 550, 450, 1000);
    fonte(35);
    escrever(ctx, d.rg, 680, 505, 540);
    escrever(ctx, d.cpf, 100, 565, 590);
    fonte(30);
    escrever(ctx, ruaNumero, 100, 615, 1370);
    escrever(ctx, d.bairro, 100, 680, 550);
    escrever(ctx, d.cidade, 800, 680, 470);
    escrever(ctx, d.estado, 1450, 680, 120);
    escrever(ctx, dia, 1025, 1100);
    escrever(ctx, mes, 1200, 1100, 260);
  }
  return comprimir(tela);
}

async function comprimir(tela) {
  let escala = 1;
  for (let tentativa = 0; tentativa < 8; tentativa++) {
    const alvo = document.createElement("canvas");
    alvo.width = Math.round(tela.width * escala);
    alvo.height = Math.round(tela.height * escala);
    alvo.getContext("2d").drawImage(tela, 0, 0, alvo.width, alvo.height);
    const blob = await new Promise((ok) => alvo.toBlob(ok, "image/jpeg", 0.85));
    if (blob.size <= LIMITE_BYTES) return new Uint8Array(await blob.arrayBuffer());
    escala *= 0.85;
  }
  throw new Error("Não foi possível reduzir o tamanho da procuração");
}

/**
 * Gera todos os documentos de um pedido com receita controlada.
 * @param {{tipoPessoa:"PF"|"PJ", profissional:object, estabelecimento:object|null, receituarios:string[]}} pedido
 */
export async function gerarDocumentos({ tipoPessoa, profissional, estabelecimento, receituarios }) {
  const pj = tipoPessoa === "PJ";
  const endereco = pj ? estabelecimento : profissional;
  // Como no sistema original: na Pessoa Jurídica a procuração sai em nome da
  // razão social, com o CNPJ no lugar do CPF e sem RG.
  const outorgante = {
    nome: pj ? estabelecimento.razaoSocial : profissional.nome,
    rg: pj ? "" : profissional.rg,
    cpf: pj ? estabelecimento.cnpj : profissional.cpf,
    rua: endereco.rua,
    numero: endereco.numero,
    complemento: endereco.complemento,
    bairro: endereco.bairro,
    cidade: endereco.cidade,
    estado: endereco.estado,
  };

  const modelos = [];
  if (receituarios.some((t) => t !== "tipo_amarelo")) modelos.push("procuracao");
  if (receituarios.includes("tipo_amarelo")) modelos.push("procuracao_a");

  const arquivos = [];
  for (const modelo of modelos) {
    arquivos.push({
      chave: modelo,
      bytes: await gerarProcuracao(modelo, outorgante),
      mimeType: "image/jpeg",
      fileName: modelo === "procuracao_a" ? "procuracao-receita-amarela.jpg" : "procuracao.jpg",
    });
  }
  arquivos.push({
    chave: "autorizacao",
    bytes: await fillAuthorizationPdf({ profissional, estabelecimento: pj ? estabelecimento : null }),
    mimeType: "application/pdf",
    fileName: "autorizacao.pdf",
  });
  return arquivos;
}
