// "Minhas compras" e acompanhamento de um pedido (sem login: vale para os
// pedidos feitos neste navegador).
import { usuarioDoCliente } from "../anonAuth.js";
import { db } from "../firebaseApp.js";
import { servicoPedidos, STATUS, NOMES_ARQUIVOS } from "../pedidoService.js";
import { html, montar, dinheiro, baixar, avisar } from "../ui.js";
import { linkWhatsApp, LOJA } from "../config.js";

const pedidos = servicoPedidos(db);
const dataHora = (t) => t?.toDate?.().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) ?? "";

export async function telaPedidos(alvo) {
  montar(alvo, html`<p class="carregando">Buscando suas compras…</p>`);
  const usuario = await usuarioDoCliente();
  // Pedidos da versão anterior do site (sem itens) não entram na lista.
  const lista = (await pedidos.doCliente(usuario.uid)).filter((p) => p.itens);

  montar(alvo, html`
    <h1>Minhas compras</h1>
    <p>Aparecem aqui os pedidos feitos neste navegador. Guarde o número do protocolo.</p>
    ${lista.length ? lista.map((p) => html`
      <a class="painel pedido-resumo" href="#/pedido/${p.protocolo}">
        <div><b>${p.protocolo}</b><small>${dataHora(p.createdAt)}</small></div>
        <div>${(p.itens ?? []).map((i) => html`<span>${i.qtd}× ${i.nome} ${i.opcao}</span>`)}</div>
        <div><span class="status">${STATUS[p.status] ?? p.status}</span><strong>${dinheiro(p.total)}</strong></div>
      </a>`) : html`<div class="painel vazio"><h2>Você ainda não tem compras</h2><a class="botao" href="#/c/todos">Ver produtos</a></div>`}`);
}

function proximosPassos(p) {
  if (p.status === "CANCELADO") {
    return ["Este pedido foi cancelado. Em caso de dúvida, fale com a gente pelo WhatsApp."];
  }
  if (!p.receituarios?.length) {
    return ["Envie o pedido pelo WhatsApp para combinar arte, pagamento e entrega."];
  }
  return [
    "Baixe os documentos abaixo e assine a procuração no gov.br.",
    "Separe o CRM / CRMV / CRO (frente e verso).",
    ...(p.tipoPessoa === "PJ"
      ? ["Separe o cartão CNPJ e o certificado de regularidade."]
      : ["Separe um comprovante do endereço de atendimento no seu nome (água, luz ou telefone, com até 90 dias)."]),
    "Envie tudo pelo WhatsApp, informando o número do protocolo.",
  ];
}

function mensagemWhatsApp(p) {
  const itens = p.itens.map((i) => `• ${i.qtd}x ${i.nome} ${i.opcao}`.trim()).join("\n");
  return `Olá! Fiz o pedido ${p.protocolo} na loja online.\n${itens}\nTotal: ${dinheiro(p.total)}${p.temSobConsulta ? " + itens sob consulta" : ""}`;
}

export async function telaPedido(alvo, { parametro: protocolo, consulta }) {
  montar(alvo, html`<p class="carregando">Carregando pedido…</p>`);
  const usuario = await usuarioDoCliente();
  const naoAchou = html`<div class="painel vazio"><h2>Pedido não encontrado neste navegador</h2>
    <p>Se você comprou em outro aparelho, fale com a gente: ${LOJA.whatsappExibicao}.</p><a class="botao" href="#/pedidos">Minhas compras</a></div>`;

  let pedido;
  try {
    pedido = await pedidos.buscar(protocolo);
  } catch (erro) {
    // As regras negam leitura de pedido de outra pessoa.
    if (erro.code !== "permission-denied") throw erro;
  }
  if (!pedido?.itens) return montar(alvo, naoAchou);
  const eventos = await pedidos.historico(protocolo);
  const controlado = pedido.receituarios?.length > 0;

  montar(alvo, html`
    ${consulta.has("novo") && html`<div class="sucesso"><h1>Pedido confirmado!</h1><p>Seu protocolo é <b>${pedido.protocolo}</b>. Agora envie o pedido para a gráfica pelo WhatsApp.</p></div>`}
    <div class="duas-colunas">
      <div>
        <section class="painel">
          <div class="painel__titulo"><h2>${pedido.protocolo}</h2><span class="status ${pedido.status === "PENDENCIA" ? "status--alerta" : ""}">${STATUS[pedido.status] ?? pedido.status}</span></div>
          <ol class="proximos">${proximosPassos(pedido).map((t) => html`<li>${t}</li>`)}</ol>
          <a class="botao botao--zap" target="_blank" rel="noopener" href="${linkWhatsApp(mensagemWhatsApp(pedido))}">Enviar pelo WhatsApp</a>
        </section>

        ${controlado && html`
          <section class="painel">
            <h2>Documentos</h2>
            ${pedido.arquivos?.length ? html`
              <div class="botoes">
                ${pedido.arquivos.map((chave) => html`<button class="botao botao--suave" data-arquivo="${chave}">Baixar ${NOMES_ARQUIVOS[chave] ?? chave}</button>`)}
                <button class="botao botao--suave" data-todos="pdf">Tudo em um PDF</button>
                <button class="botao botao--suave" data-todos="zip">Tudo em ZIP</button>
              </div>` : html`<button class="botao" id="gerar">Gerar documentos</button>`}
          </section>`}

        <section class="painel">
          <h2>Acompanhamento</h2>
          <ul class="historico">
            <li><small>${dataHora(pedido.createdAt)}</small> Pedido recebido</li>
            ${eventos.map((e) => html`<li class="${e.statusNovo === "PENDENCIA" ? "alerta" : ""}"><small>${dataHora(e.data)}</small>
              ${e.statusNovo ? STATUS[e.statusNovo] ?? e.statusNovo : e.acao}${e.observacao && html` — ${e.observacao}`}</li>`)}
          </ul>
        </section>
      </div>

      <aside class="painel resumo">
        <h3>Sua compra</h3>
        ${pedido.itens.map((i) => html`<p><span>${i.qtd}× ${i.nome} ${i.opcao}</span><span>${dinheiro(i.preco === null ? null : i.preco * i.qtd)}</span></p>`)}
        <p class="resumo__total"><span>Total</span><span>${dinheiro(pedido.total)}</span></p>
        <small>Frete e pagamento a combinar.</small>
      </aside>
    </div>`);

  const todosArquivos = () => Promise.all(pedido.arquivos.map((chave) => pedidos.buscarArquivo(protocolo, chave)));

  alvo.addEventListener("click", async (e) => {
    const botao = e.target.closest("button");
    if (!botao) return;
    botao.disabled = true;
    try {
      if (botao.dataset.arquivo) {
        const a = await pedidos.buscarArquivo(protocolo, botao.dataset.arquivo);
        baixar(a.bytes, a.mimeType, `${protocolo}-${a.fileName}`);
      } else if (botao.dataset.todos) {
        const { pdfUnico, zipDoProcesso } = await import("../pdfMergeService.js");
        const arquivos = await todosArquivos();
        if (botao.dataset.todos === "pdf") baixar(await pdfUnico(arquivos), "application/pdf", `${protocolo}.pdf`);
        else baixar(await zipDoProcesso(protocolo, arquivos), "application/zip", `${protocolo}.zip`);
      } else if (botao.id === "gerar") {
        const { gerarDocumentos } = await import("../documentos.js");
        await pedidos.salvarDocumentos(protocolo, await gerarDocumentos(pedido), usuario.uid);
        window.dispatchEvent(new HashChangeEvent("hashchange")); // recarrega a página do pedido
      }
    } catch (erro) {
      console.error(erro);
      avisar("Não foi possível concluir. Tente de novo.");
    } finally {
      botao.disabled = false;
    }
  });
}
