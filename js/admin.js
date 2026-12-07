// Painel da gráfica. A checagem de administrador aqui só decide o que mostrar;
// quem protege os dados são as regras do Firestore (firestore.rules).
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.5.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged }
  from "https://www.gstatic.com/firebasejs/11.5.0/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/11.5.0/firebase-firestore.js";
import { firebaseConfig } from "./firebaseApp.js";
import { servicoPedidos, STATUS, NOMES_ARQUIVOS } from "./pedidoService.js";
import { carregarCatalogo } from "./catalogo.js";
import { html, montar, dinheiro, baixar, avisar } from "./ui.js";

// Instância separada: entrar no painel não derruba a sessão da loja.
const app = initializeApp(firebaseConfig, "painel");
const auth = getAuth(app);
const db = getFirestore(app);
const pedidos = servicoPedidos(db);

const tela = document.getElementById("app");
const sair = document.getElementById("sair");
const dataHora = (t) => t?.toDate?.().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) ?? "";

sair.addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async (usuario) => {
  sair.hidden = !usuario;
  if (!usuario) return telaLogin();
  try {
    const admin = await getDoc(doc(db, "admins", usuario.uid));
    if (!admin.exists()) return telaSemAcesso(usuario);
    await rotear(usuario);
    window.onhashchange = () => rotear(usuario).catch(falhou);
  } catch (erro) {
    falhou(erro);
  }
});

function falhou(erro) {
  console.error(erro);
  montar(tela, html`<div class="painel vazio"><h2>Não foi possível carregar</h2><p>${erro.message}</p></div>`);
}

function telaLogin() {
  window.onhashchange = null;
  montar(tela, html`<div class="painel vazio"><h2>Entrar no painel</h2><p>Use a conta Google de administrador.</p><button class="botao" id="entrar">Entrar com Google</button></div>`);
  tela.querySelector("#entrar").addEventListener("click", () =>
    signInWithPopup(auth, new GoogleAuthProvider()).catch((erro) => {
      console.error(erro);
      avisar("Não foi possível entrar. Tente de novo.");
    }));
}

function telaSemAcesso(usuario) {
  montar(tela, html`<div class="painel"><h2>Esta conta ainda não é administradora</h2>
    <p>Para liberar (só uma vez), abra o Console do Firebase → Firestore Database → <b>Iniciar coleção</b>, com o nome <b>admins</b>, e crie um documento com este ID:</p>
    <p><code style="font-size:1.1rem">${usuario.uid}</code></p>
    <p>Dentro dele, crie um campo qualquer (por exemplo <b>email</b> = ${usuario.email}). Depois recarregue esta página.</p>
    <a class="botao" target="_blank" rel="noopener" href="https://console.firebase.google.com/project/grafica-ggs/firestore">Abrir o Console</a></div>`);
}

async function rotear(usuario) {
  const protocolo = decodeURIComponent(location.hash.slice(1));
  window.scrollTo(0, 0);
  if (protocolo) await telaDetalhe(usuario, protocolo);
  else await telaLista();
}

async function telaLista() {
  const lista = await pedidos.todos();
  montar(tela, html`
    <div class="painel__titulo"><h1>Pedidos (${lista.length})</h1>
      <div class="botoes">
        <input type="search" id="filtro" placeholder="Protocolo, nome ou CRM" style="padding:8px 10px">
        <select id="status"><option value="">Todos os status</option>${Object.entries(STATUS).map(([v, r]) => html`<option value="${v}">${r}</option>`)}</select>
      </div>
    </div>
    <div id="linhas"></div>`);

  const desenhar = () => {
    const termo = tela.querySelector("#filtro").value.trim().toLowerCase();
    const status = tela.querySelector("#status").value;
    const visiveis = lista.filter((p) =>
      (!status || p.status === status) &&
      (!termo || [p.protocolo, p.cliente?.nome, p.profissional?.nome, p.profissional?.crm].join(" ").toLowerCase().includes(termo)));
    montar(tela.querySelector("#linhas"), visiveis.length ? visiveis.map((p) => html`
      <a class="painel pedido-resumo" href="#${p.protocolo}">
        <div><b>${p.protocolo}</b><small>${dataHora(p.createdAt)}</small></div>
        <div><span>${p.cliente?.nome ?? p.profissional?.nome ?? ""}</span>${(p.itens ?? []).map((i) => html`<small>${i.qtd}× ${i.nome} ${i.opcao}</small>`)}</div>
        <div><span class="status">${STATUS[p.status] ?? p.status}</span><strong>${dinheiro(p.total)}</strong></div>
      </a>`) : html`<div class="painel vazio">Nenhum pedido.</div>`);
  };
  tela.querySelector("#filtro").addEventListener("input", desenhar);
  tela.querySelector("#status").addEventListener("change", desenhar);
  desenhar();
}

const ROTULOS = {
  nome: "Nome", nomeSocial: "Nome social", telefone: "Telefone", email: "E-mail", modo: "Modo",
  crm: "CRM/CRMV/CRO", especialidade: "Especialidade", cpf: "CPF", rg: "RG", razaoSocial: "Razão social",
  cnpj: "CNPJ", cep: "CEP", rua: "Rua", numero: "Número", complemento: "Complemento", bairro: "Bairro",
  cidade: "Cidade", estado: "UF",
};

const bloco = (titulo, dados) => dados && html`
  <section class="painel"><h2>${titulo}</h2><dl class="conferencia">
    ${Object.entries(dados).filter(([, v]) => v).map(([k, v]) => html`<dt>${ROTULOS[k] ?? k}</dt><dd>${v}</dd>`)}
  </dl></section>`;

async function telaDetalhe(usuario, protocolo) {
  const [pedido, catalogo] = await Promise.all([pedidos.buscar(protocolo), carregarCatalogo()]);
  if (!pedido) return montar(tela, html`<div class="painel vazio"><h2>Pedido não encontrado</h2><a href="#">Voltar</a></div>`);
  const eventos = await pedidos.historico(protocolo);

  // O preço gravado vem do navegador do cliente: confira contra o catálogo.
  const itens = (pedido.itens ?? []).map((i) => {
    const atual = catalogo.porSku.get(i.sku)?.opcao.preco;
    return { ...i, divergente: atual !== undefined && atual !== i.preco, atual };
  });
  const digitos = String(pedido.cliente?.telefone ?? pedido.profissional?.telefone ?? "").replace(/\D/g, "");
  const telefone = digitos.length > 11 && digitos.startsWith("55") ? digitos.slice(2) : digitos;
  const saudacao = `Olá! Aqui é da Gráfica GGS, sobre o seu pedido ${protocolo}.`;
  // Pedidos da versão anterior do site: sem lista de itens e com as
  // autorizações geradas com Cidade/Bairro trocados.
  const antigo = !pedido.itens;
  const chaves = Array.isArray(pedido.arquivos) ? pedido.arquivos
    : [pedido.temProcuracao && "procuracao", pedido.temAutorizacao && "autorizacao"].filter(Boolean);

  montar(tela, html`
    <p><a href="#">← Todos os pedidos</a></p>
    <div class="painel__titulo"><h1>${pedido.protocolo ?? protocolo}</h1><span class="status">${STATUS[pedido.status] ?? pedido.status}</span></div>

    <section class="painel"><h2>Itens</h2>
      ${itens.map((i) => html`<p>${i.qtd}× ${i.nome} ${i.opcao} — ${dinheiro(i.preco)}
        ${i.divergente && html`<span class="status status--alerta">catálogo: ${dinheiro(i.atual)}</span>`}</p>`)}
      <p><b>Total informado: ${dinheiro(pedido.total)}</b></p>
      ${pedido.observacao && html`<div class="alerta">${pedido.observacao}</div>`}
      ${telefone.length >= 10 && html`<p><a class="botao botao--zap" target="_blank" rel="noopener" href="https://wa.me/55${telefone}?text=${encodeURIComponent(saudacao)}">Chamar o cliente no WhatsApp</a></p>`}
    </section>

    ${bloco("Comprador", pedido.cliente)}
    ${bloco("Entrega", pedido.entrega)}
    ${bloco("Profissional", pedido.profissional)}
    ${bloco("Estabelecimento", pedido.estabelecimento)}

    ${antigo && pedido.profissional && html`<section class="painel"><div class="alerta">Pedido da versão antiga do site: a autorização salva saiu com Cidade e Bairro trocados e com um quadro marcado na área da VISA. Use a versão corrigida.</div>
      <p><button class="botao" id="corrigir">Baixar documentos corrigidos</button></p></section>`}

    ${chaves.length > 0 && html`<section class="painel"><h2>Documentos gerados</h2><div class="botoes">
      ${chaves.map((chave) => html`<button class="botao botao--suave" data-arquivo="${chave}">${NOMES_ARQUIVOS[chave] ?? chave}</button>`)}
      <button class="botao botao--suave" data-todos="pdf">PDF único</button>
      <button class="botao botao--suave" data-todos="zip">Baixar processo (ZIP)</button>
    </div></section>`}

    <section class="painel"><h2>Mudar status</h2>
      <form id="mudar">
        <p><select name="status">${Object.entries(STATUS).map(([v, r]) => html`<option value="${v}" ${v === pedido.status ? "selected" : ""}>${r}</option>`)}</select></p>
        <label class="bloco">Mensagem para o cliente (aparece no pedido)<textarea name="observacao" maxlength="500" placeholder="Ex.: é necessário enviar um novo comprovante de endereço."></textarea></label>
        <p><button class="botao">Salvar</button></p>
      </form>
    </section>

    <section class="painel"><h2>Histórico</h2><ul class="historico">
      <li><small>${dataHora(pedido.createdAt)}</small>Pedido criado</li>
      ${eventos.map((e) => html`<li><small>${dataHora(e.data)}</small>${e.acao}
        ${e.statusNovo && html`: ${STATUS[e.statusAnterior] ?? e.statusAnterior} → ${STATUS[e.statusNovo] ?? e.statusNovo}`}
        ${e.observacao && html` — ${e.observacao}`}</li>`)}
    </ul></section>`);

  tela.querySelector("#mudar").addEventListener("submit", async (e) => {
    e.preventDefault();
    const dados = new FormData(e.target);
    try {
      await pedidos.mudarStatus(protocolo, pedido.status, dados.get("status"), dados.get("observacao").trim(), usuario.uid);
      avisar("Status atualizado.");
      await telaDetalhe(usuario, protocolo);
    } catch (erro) {
      console.error(erro);
      avisar("Não foi possível salvar.");
    }
  });

  tela.querySelector("#corrigir")?.addEventListener("click", async () => {
    try {
      const [{ gerarDocumentos }, { zipDoProcesso }] = await Promise.all([import("./documentos.js"), import("./pdfMergeService.js")]);
      const arquivos = await gerarDocumentos({ ...pedido, receituarios: pedido.receituarios ?? [] });
      baixar(await zipDoProcesso(protocolo, arquivos), "application/zip", `${protocolo}-corrigido.zip`);
    } catch (erro) {
      console.error(erro);
      avisar("Não foi possível gerar. Confira os dados do pedido.");
    }
  });

  tela.querySelectorAll("[data-arquivo], [data-todos]").forEach((botao) => botao.addEventListener("click", async () => {
    try {
      if (botao.dataset.arquivo) {
        const a = await pedidos.buscarArquivo(protocolo, botao.dataset.arquivo);
        return baixar(a.bytes, a.mimeType, `${protocolo}-${a.fileName}`);
      }
      const { pdfUnico, zipDoProcesso } = await import("./pdfMergeService.js");
      const arquivos = await Promise.all(chaves.map((c) => pedidos.buscarArquivo(protocolo, c)));
      if (botao.dataset.todos === "pdf") baixar(await pdfUnico(arquivos), "application/pdf", `${protocolo}.pdf`);
      else baixar(await zipDoProcesso(protocolo, arquivos), "application/zip", `${protocolo}.zip`);
    } catch (erro) {
      console.error(erro);
      avisar("Não foi possível baixar.");
    }
  }));
}
