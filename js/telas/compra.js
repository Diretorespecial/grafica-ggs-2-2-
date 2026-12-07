// Carrinho e finalização da compra (com os documentos da VISA quando o
// carrinho tem receita controlada).
import { resumo, mudarQuantidade, remover, esvaziar } from "../carrinho.js";
import { html, montar, dinheiro, avisar } from "../ui.js";
import { LOJA } from "../config.js";

const RASCUNHO = "ggs_checkout";

const resumoLateral = (r, botao) => html`
  <aside class="painel resumo">
    <h3>Resumo da compra</h3>
    ${r.linhas.map((l) => html`<p><span>${l.qtd}× ${l.produto.nome} ${l.opcao.rotulo}</span><span>${dinheiro(l.opcao.preco === null ? null : l.opcao.preco * l.qtd)}</span></p>`)}
    <p><span>Frete</span><span>A combinar</span></p>
    <p class="resumo__total"><span>Total</span><span>${dinheiro(r.total)}</span></p>
    ${r.temSobConsulta && html`<small>Itens "sob consulta" não entram no total.</small>`}
    ${botao}
  </aside>`;

const vazio = html`<div class="painel vazio"><h2>Seu carrinho está vazio</h2><a class="botao" href="#/c/todos">Ver produtos</a></div>`;

export function telaCarrinho(alvo, { catalogo }) {
  const desenhar = () => {
    const r = resumo(catalogo);
    if (!r.linhas.length) return montar(alvo, vazio);
    montar(alvo, html`
      <div class="duas-colunas">
        <section class="painel">
          <h1>Carrinho</h1>
          ${r.linhas.map((l) => html`
            <div class="linha">
              <img src="${l.produto.foto}" alt="">
              <div class="linha__nome"><a href="#/p/${l.produto.slug}">${l.produto.nome}</a><small>${l.opcao.rotulo}</small>
                <button class="link" data-remover="${l.sku}">Excluir</button></div>
              <div class="passos">
                <button type="button" data-passo="-1" data-sku="${l.sku}" aria-label="Diminuir quantidade">−</button>
                <input type="number" inputmode="numeric" min="1" max="99" value="${l.qtd}" data-qtd="${l.sku}" aria-label="Quantidade">
                <button type="button" data-passo="1" data-sku="${l.sku}" aria-label="Aumentar quantidade">+</button>
              </div>
              <strong>${dinheiro(l.opcao.preco === null ? null : l.opcao.preco * l.qtd)}</strong>
            </div>`)}
        </section>
        ${resumoLateral(r, html`<a class="botao botao--largo flutuante" href="#/checkout">Continuar a compra · ${dinheiro(r.total)}</a>`)}
      </div>`);
  };

  alvo.addEventListener("click", (e) => {
    const { remover: excluir, passo, sku } = e.target.dataset;
    if (excluir) { remover(excluir); desenhar(); }
    if (passo) {
      const linha = resumo(catalogo).linhas.find((l) => l.sku === sku);
      mudarQuantidade(sku, linha.qtd + Number(passo));
      desenhar();
    }
  });
  alvo.addEventListener("change", (e) => {
    const sku = e.target.dataset.qtd;
    if (sku) { mudarQuantidade(sku, Number(e.target.value) || 1); desenhar(); }
  });
  desenhar();
}

// ---------- Finalização ----------

const ENDERECO = [
  ["cep", "CEP", { required: true, inputmode: "numeric", autocomplete: "postal-code" }],
  ["rua", "Rua / Avenida", { required: true }],
  ["numero", "Número", { required: true }],
  ["complemento", "Complemento", {}],
  ["bairro", "Bairro", { required: true }],
  ["cidade", "Cidade", { required: true }],
  ["estado", "UF", { required: true, maxlength: 2 }],
];

function lerRascunho() {
  let d = {};
  try { d = JSON.parse(localStorage.getItem(RASCUNHO)) ?? {}; } catch { /* rascunho corrompido: começa de novo */ }
  return {
    cliente: {}, entrega: { modo: "retirada", estado: "MG" }, tipoPessoa: "PF",
    profissional: {}, empresa: {}, consultorio: { estado: "MG" }, observacao: "", ...d,
  };
}

const campos = (grupo, lista, valores) => html`
  <div class="campos">${lista.map(([nome, rotulo, a]) => html`
    <label>${rotulo}${a.required ? " *" : ""}
      <input name="${grupo}.${nome}" value="${valores[nome] ?? ""}" type="${a.type ?? "text"}"
        maxlength="${a.maxlength ?? 120}" ${a.required ? "required" : ""}
        inputmode="${a.inputmode ?? "text"}" autocomplete="${a.autocomplete ?? "on"}" placeholder="${a.placeholder ?? ""}">
    </label>`)}</div>`;

const escolha = (nome, atual, opcoes) => html`
  <div class="opcoes">${opcoes.map(([v, rotulo]) => html`
    <label><input type="radio" name="${nome}" value="${v}" ${v === atual ? "checked" : ""}><span>${rotulo}</span></label>`)}</div>`;

const texto = (v) => (v ?? "").trim();
const preencher = (lista, valores) => Object.fromEntries(lista.map(([n]) => [n, texto(valores[n])]));

function montarPedido(d, r) {
  const controlado = r.tipos.length > 0;
  const pj = d.tipoPessoa === "PJ";
  const consultorio = preencher(ENDERECO, d.consultorio);
  const p = d.profissional;

  const profissional = controlado ? {
    nome: texto(p.nome), nomeSocial: texto(p.nomeSocial), crm: texto(p.crm), especialidade: texto(p.especialidade),
    telefone: texto(p.telefone), cpf: pj ? "" : texto(p.cpf), rg: pj ? "" : texto(p.rg),
    ...consultorio,
  } : null;

  const estabelecimento = controlado && pj ? {
    razaoSocial: texto(d.empresa.razaoSocial), cnpj: texto(d.empresa.cnpj),
    crm: profissional.crm, especialidade: profissional.especialidade, telefone: profissional.telefone,
    ...consultorio,
  } : null;

  return {
    itens: r.linhas.map((l) => ({ sku: l.sku, nome: l.produto.nome, opcao: l.opcao.rotulo, preco: l.opcao.preco, qtd: l.qtd })),
    total: r.total,
    temSobConsulta: r.temSobConsulta,
    cliente: { nome: texto(d.cliente.nome), telefone: texto(d.cliente.telefone), email: texto(d.cliente.email) },
    entrega: d.entrega.modo === "envio" ? { modo: "envio", ...preencher(ENDERECO, d.entrega) } : { modo: "retirada" },
    observacao: texto(d.observacao),
    receituarios: r.tipos,
    tipoPessoa: controlado ? d.tipoPessoa : null,
    profissional,
    estabelecimento,
  };
}

export function telaCheckout(alvo, { catalogo }) {
  const r = resumo(catalogo);
  if (!r.linhas.length) return montar(alvo, vazio);

  const controlado = r.tipos.length > 0;
  const etapas = ["Contato e entrega", ...(controlado ? ["Dados para a VISA"] : []), "Revisão"];
  const dados = lerRascunho();
  let etapa = 0;
  let arquivos = null;
  const salvar = () => localStorage.setItem(RASCUNHO, JSON.stringify(dados));

  const contato = () => html`
    <h2>Quem está comprando?</h2>
    ${campos("cliente", [
      ["nome", "Nome completo", { required: true, autocomplete: "name" }],
      ["telefone", "WhatsApp com DDD", { required: true, type: "tel", inputmode: "tel", autocomplete: "tel" }],
      ["email", "E-mail", { type: "email", inputmode: "email", autocomplete: "email" }],
    ], dados.cliente)}
    <h2>Como quer receber?</h2>
    ${escolha("modo", dados.entrega.modo, [["retirada", "Retirar na gráfica"], ["envio", "Receber no meu endereço"]])}
    ${dados.entrega.modo === "envio" ? campos("entrega", ENDERECO, dados.entrega) : html`<p>${LOJA.endereco}</p>`}
    <label class="bloco">Observações sobre o pedido<textarea name="observacao" maxlength="500">${dados.observacao}</textarea></label>`;

  const visa = () => html`
    <h2>Dados do receituário controlado</h2>
    <p>Preencha uma vez: usamos na procuração e na autorização oficial.</p>
    ${escolha("tipoPessoa", dados.tipoPessoa, [["PF", "Em nome do profissional"], ["PJ", "Em nome do estabelecimento"]])}
    ${dados.tipoPessoa === "PJ" && campos("empresa", [
      ["razaoSocial", "Razão social", { required: true }],
      ["cnpj", "CNPJ", { required: true, inputmode: "numeric" }],
    ], dados.empresa)}
    ${campos("profissional", [
      ["nome", "Nome do(a) profissional", { required: true }],
      ["nomeSocial", "Nome social", {}],
      ["crm", "CRM / CRMV / CRO", { required: true, placeholder: "CRM-MG 12345" }],
      ["especialidade", "Especialidade", { required: true }],
      ["telefone", "Telefone", { required: true, type: "tel", inputmode: "tel" }],
      ...(dados.tipoPessoa === "PF" ? [["cpf", "CPF", { required: true, inputmode: "numeric" }], ["rg", "RG", { required: true }]] : []),
    ], dados.profissional)}
    <h3>Endereço do consultório</h3>
    ${dados.entrega.modo === "envio" && html`<button type="button" class="link" data-copiar>Usar o mesmo endereço da entrega</button>`}
    ${campos("consultorio", ENDERECO, dados.consultorio)}`;

  const revisao = () => {
    const p = montarPedido(dados, r);
    return html`
      <h2>Confira antes de confirmar</h2>
      <dl class="conferencia">
        <dt>Comprador</dt><dd>${p.cliente.nome} · ${p.cliente.telefone}</dd>
        <dt>Entrega</dt><dd>${p.entrega.modo === "envio" ? `${p.entrega.rua}, ${p.entrega.numero} - ${p.entrega.bairro}, ${p.entrega.cidade}/${p.entrega.estado}` : "Retirada na gráfica"}</dd>
        ${controlado && html`
          <dt>Profissional</dt><dd>${p.profissional.nome} · ${p.profissional.crm}</dd>
          ${p.estabelecimento && html`<dt>Estabelecimento</dt><dd>${p.estabelecimento.razaoSocial} · ${p.estabelecimento.cnpj}</dd>`}
          <dt>Consultório</dt><dd>${p.profissional.rua}, ${p.profissional.numero} - ${p.profissional.bairro}, ${p.profissional.cidade}/${p.profissional.estado}</dd>`}
      </dl>
      ${controlado && html`<h3>Seus documentos</h3><div id="documentos" class="documentos"><p class="carregando">Gerando documentos…</p></div>`}
      <label class="aceite"><input type="checkbox" name="aceite" required>
        <span>Confirmo que os dados estão corretos e autorizo a ${LOJA.nome} a usá-los para atender este pedido.</span></label>`;
  };

  async function gerarPrevia() {
    const caixa = alvo.querySelector("#documentos");
    const botao = alvo.querySelector("#avancar");
    botao.disabled = true;
    try {
      const { gerarDocumentos } = await import("../documentos.js");
      const gerados = await gerarDocumentos(montarPedido(dados, r));
      if (!caixa.isConnected) return;
      arquivos = gerados;
      montar(caixa, gerados.map((a) => {
        const url = URL.createObjectURL(new Blob([a.bytes], { type: a.mimeType }));
        return a.mimeType === "application/pdf"
          ? html`<a class="documento documento--pdf" href="${url}" target="_blank" rel="noopener"><b>PDF</b><span>Autorização oficial — abrir para conferir</span></a>`
          : html`<a class="documento" href="${url}" target="_blank" rel="noopener"><img src="${url}" alt=""><span>Procuração — abrir para conferir</span></a>`;
      }));
      botao.disabled = false;
    } catch (erro) {
      console.error(erro);
      montar(caixa, html`<p class="alerta">Não foi possível gerar os documentos. Volte uma etapa e tente de novo.</p>`);
    }
  }

  function desenhar() {
    const nome = etapas[etapa];
    arquivos = null;
    montar(alvo, html`
      <ol class="etapas">${etapas.map((e, i) => html`<li class="${i === etapa ? "atual" : i < etapa ? "feita" : ""}">${e}</li>`)}</ol>
      <div class="duas-colunas">
        <form class="painel" id="formulario">
          ${nome === "Contato e entrega" ? contato() : nome === "Dados para a VISA" ? visa() : revisao()}
          <div class="navegacao">
            ${etapa > 0 ? html`<button type="button" class="botao botao--suave" data-voltar>Voltar</button>` : html`<a class="botao botao--suave" href="#/carrinho">Voltar ao carrinho</a>`}
            <button class="botao" id="avancar">${nome === "Revisão" ? "Confirmar pedido" : "Continuar"}</button>
          </div>
        </form>
        ${resumoLateral(r)}
      </div>`);

    const form = alvo.querySelector("#formulario");
    form.addEventListener("input", (e) => {
      const { name, value } = e.target;
      if (!name || name === "aceite") return;
      const [grupo, campo] = name.split(".");
      if (campo) dados[grupo][campo] = value;
      else if (name === "modo") dados.entrega.modo = value;
      else dados[name] = value;
      salvar();
    });
    form.addEventListener("change", (e) => {
      if (["modo", "tipoPessoa"].includes(e.target.name)) desenhar();
    });
    form.addEventListener("click", (e) => {
      if (e.target.matches("[data-voltar]")) { etapa--; desenhar(); window.scrollTo(0, 0); }
      if (e.target.matches("[data-copiar]")) {
        dados.consultorio = preencher(ENDERECO, dados.entrega);
        salvar();
        desenhar();
      }
    });
    form.addEventListener("submit", enviar);
    if (nome === "Revisão" && controlado) gerarPrevia();
  }

  async function enviar(e) {
    e.preventDefault();
    if (etapas[etapa] !== "Revisão") {
      // Aproveita nome e telefone já digitados.
      if (etapa === 0) {
        dados.profissional.nome ||= dados.cliente.nome;
        dados.profissional.telefone ||= dados.cliente.telefone;
        salvar();
      }
      etapa++;
      desenhar();
      window.scrollTo(0, 0);
      return;
    }

    const botao = alvo.querySelector("#avancar");
    botao.disabled = true;
    botao.textContent = "Enviando pedido…";
    let protocolo;
    try {
      const [{ usuarioDoCliente }, { servicoPedidos }, { db }] = await Promise.all([
        import("../anonAuth.js"), import("../pedidoService.js"), import("../firebaseApp.js"),
      ]);
      const usuario = await usuarioDoCliente();
      const pedidos = servicoPedidos(db);
      protocolo = await pedidos.criar(usuario.uid, montarPedido(dados, r));
      if (arquivos) {
        try {
          await pedidos.salvarDocumentos(protocolo, arquivos, usuario.uid);
        } catch (erro) {
          console.error(erro);
          avisar("Pedido registrado, mas os documentos não foram salvos. Gere-os novamente na página do pedido.");
        }
      }
    } catch (erro) {
      console.error(erro);
      avisar("Não foi possível enviar o pedido agora. Seus dados continuam aqui; tente de novo.");
      botao.disabled = false;
      botao.textContent = "Confirmar pedido";
      return;
    }
    esvaziar();
    localStorage.removeItem(RASCUNHO);
    location.hash = `#/pedido/${protocolo}?novo=1`;
  }

  desenhar();
}
