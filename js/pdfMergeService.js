// ZIP do processo e PDF único (procuração primeiro, depois a autorização
// oficial já preenchida, sem regenerar nada).
import { PDFDocument } from "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm";
import JSZip from "https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm";

const LARGURA_A4 = 595.32;

async function paginaDeImagem(pdf, arquivo) {
  const img = await pdf.embedJpg(arquivo.bytes);
  const altura = (img.height * LARGURA_A4) / img.width;
  pdf.addPage([LARGURA_A4, altura]).drawImage(img, { x: 0, y: 0, width: LARGURA_A4, height: altura });
}

// Ao copiar páginas, o formulário não vai junto; por isso a CÓPIA é achatada
// (os valores viram conteúdo da página). Os botões "Limpar/Imprimir" do
// original saem antes, para não ficarem impressos.
async function anexarPdf(destino, bytes) {
  const origem = await PDFDocument.load(bytes);
  const form = origem.getForm();
  ["LIMPAR", "IMPRIMIR"].forEach((nome) => {
    const campo = form.getFields().find((f) => f.getName() === nome);
    if (campo) form.removeField(campo);
  });
  form.flatten();
  const paginas = await destino.copyPages(origem, origem.getPageIndices());
  paginas.forEach((p) => destino.addPage(p));
}

const ordenar = (arquivos) =>
  [...arquivos].sort((a, b) => Number(a.chave === "autorizacao") - Number(b.chave === "autorizacao"));

export async function pdfUnico(arquivos) {
  const pdf = await PDFDocument.create();
  for (const arquivo of ordenar(arquivos)) {
    if (arquivo.mimeType === "application/pdf") await anexarPdf(pdf, arquivo.bytes);
    else await paginaDeImagem(pdf, arquivo);
  }
  return pdf.save();
}

export async function zipDoProcesso(protocolo, arquivos) {
  const zip = new JSZip();
  const pasta = zip.folder(protocolo);
  ordenar(arquivos).forEach((a, i) => pasta.file(`${String(i + 1).padStart(2, "0")}-${a.fileName}`, a.bytes));
  return zip.generateAsync({ type: "uint8array" });
}
