// Roteador da loja (endereços com # funcionam no GitHub Pages).
import { carregarCatalogo, MENU } from "./catalogo.js";
import { totalDeItens } from "./carrinho.js";
import { LOJA, linkWhatsApp } from "./config.js";
import { html, montar } from "./ui.js";
import { telaInicio, telaLista, telaProduto } from "./telas/vitrine.js";
import { telaCarrinho, telaCheckout } from "./telas/compra.js";
import { telaPedidos, telaPedido } from "./telas/pedidos.js";

const app = document.getElementById("app");

const ROTAS = {
  "": telaInicio,
  c: telaLista,
  busca: telaLista,
  p: telaProduto,
  carrinho: telaCarrinho,
  checkout: telaCheckout,
  pedidos: telaPedidos,
  pedido: telaPedido,
};

let renderAtual = 0;

async function rotear() {
  const [rota = "", parametro = ""] = location.hash.replace(/^#\/?/, "").split("?")[0].split("/");
  const consulta = new URLSearchParams(location.hash.split("?")[1]);
  const vez = ++renderAtual;
  const alvo = document.createElement("div");

  document.querySelectorAll("#menu a").forEach((a) => a.classList.toggle("ativo", a.hash === location.hash));
  // O CSS do celular usa a rota para mostrar ou esconder menu e barra inferior.
  document.body.dataset.rota = ROTAS[rota] && rota ? rota : "inicio";
  const aba = { busca: "c", p: "c", pedido: "pedidos" }[rota] ?? document.body.dataset.rota;
  document.querySelectorAll("[data-aba]").forEach((a) => a.toggleAttribute("aria-current", a.dataset.aba === aba));
  try {
    const catalogo = await carregarCatalogo();
    if (vez !== renderAtual) return;
    app.replaceChildren(alvo);
    window.scrollTo(0, 0);
    await (ROTAS[rota] ?? telaInicio)(alvo, {
      catalogo, rota, consulta, parametro: decodeURIComponent(parametro),
    });
  } catch (erro) {
    console.error(erro);
    if (vez !== renderAtual) return;
    montar(app, html`<div class="painel vazio">
      <h2>Não foi possível carregar esta página</h2>
      <p>Verifique sua internet e tente de novo, ou fale com a gente no WhatsApp ${LOJA.whatsappExibicao}.</p>
      <a class="botao" href="#/">Voltar ao início</a>
    </div>`);
  }
}

function atualizarContador() {
  const n = totalDeItens();
  document.querySelectorAll("[data-contador]").forEach((marca) => {
    marca.textContent = n;
    marca.hidden = !n;
  });
}

montar(document.getElementById("menu"), html`
  <a href="#/c/todos">Todos os produtos</a>
  ${MENU.map((m) => html`<a href="#/c/${m.slug}">${m.nome}</a>`)}`);

montar(document.getElementById("rodape"), html`
  <div><strong>${LOJA.nome}</strong><p>${LOJA.endereco}</p><p>CNPJ ${LOJA.cnpj}</p></div>
  <div><strong>Atendimento</strong>
    <p><a href="${linkWhatsApp("Olá! Vim pela loja online da GGS.")}" target="_blank" rel="noopener">WhatsApp ${LOJA.whatsappExibicao}</a></p>
    <p><a href="tel:+55${LOJA.telefone.replace(/\D/g, "")}">Telefone ${LOJA.telefone}</a></p></div>
  <div><strong>Mais</strong>
    <p><a href="${LOJA.site}" target="_blank" rel="noopener">Site institucional</a></p>
    <p><a href="admin.html">Painel da gráfica</a></p>
    <p>Seus dados são usados somente para atender o seu pedido.</p></div>`);

document.querySelectorAll("#zap, #zap-barra").forEach((a) => { a.href = linkWhatsApp("Olá! Vim pela loja online da GGS."); });

document.getElementById("busca").addEventListener("submit", (e) => {
  e.preventDefault();
  const termo = document.getElementById("termo").value.trim();
  location.hash = termo ? `#/busca/${encodeURIComponent(termo)}` : "#/c/todos";
});

document.addEventListener("carrinho", atualizarContador);
window.addEventListener("storage", atualizarContador);
window.addEventListener("hashchange", rotear);
atualizarContador();
rotear();
