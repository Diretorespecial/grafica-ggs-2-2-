// Utilitários de interface. Todo valor interpolado em html`` é escapado — o site
// não tem login, então qualquer texto vindo do banco pode ser malicioso.

class Seguro {
  constructor(texto) { this.texto = texto; }
  toString() { return this.texto; }
}

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapar = (v) => String(v).replace(/[&<>"']/g, (c) => ESCAPES[c]);

function renderizar(v) {
  if (v === null || v === undefined || v === false) return "";
  if (v instanceof Seguro) return v.texto;
  if (Array.isArray(v)) return v.map(renderizar).join("");
  return escapar(v);
}

export function html(partes, ...valores) {
  return new Seguro(partes.reduce((s, p, i) => s + p + (i < valores.length ? renderizar(valores[i]) : ""), ""));
}

export function montar(el, conteudo) {
  el.innerHTML = renderizar(conteudo);
}

export const dinheiro = (centavos) =>
  centavos === null || centavos === undefined
    ? "Sob consulta"
    : (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function avisar(mensagem) {
  const caixa = document.getElementById("avisos");
  const item = document.createElement("div");
  item.className = "toast";
  item.textContent = mensagem;
  caixa.append(item);
  setTimeout(() => item.remove(), 4500);
}

export function baixar(bytes, tipo, nome) {
  const url = URL.createObjectURL(new Blob([bytes], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
