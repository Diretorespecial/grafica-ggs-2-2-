// Início, listagem (categoria/busca) e página do produto.
import { MENU, DESTAQUES, menorPreco, daCategoria, buscar } from "../catalogo.js";
import { adicionar } from "../carrinho.js";
import { html, montar, dinheiro, avisar } from "../ui.js";
import { LOJA, linkWhatsApp } from "../config.js";

const preco = (centavos) => {
  if (centavos === null) return html`<span class="preco preco--consulta">Sob consulta</span>`;
  const [reais, cents] = (centavos / 100).toFixed(2).split(".");
  return html`<span class="preco">R$ ${Number(reais).toLocaleString("pt-BR")}<sup>${cents}</sup></span>`;
};

const cartao = (p) => html`
  <a class="cartao" href="#/p/${p.slug}">
    <div class="cartao__foto"><img loading="lazy" src="${p.foto}" alt=""></div>
    <div class="cartao__texto">
      <h3>${p.nome}</h3>
      ${p.opcoes.length > 1 && html`<small>a partir de</small>`}
      ${preco(menorPreco(p))}
      ${p.tipo && html`<span class="selo">Documentos da VISA gerados na compra</span>`}
    </div>
  </a>`;

const prateleira = (titulo, produtos, link) => produtos.length > 0 && html`
  <section class="painel">
    <div class="painel__titulo"><h2>${titulo}</h2>${link && html`<a href="${link}">Ver todos</a>`}</div>
    <div class="trilho">${produtos.map(cartao)}</div>
  </section>`;

export function telaInicio(alvo, { catalogo }) {
  const { produtos, porSlug } = catalogo;
  const destaques = DESTAQUES.map((id) => porSlug.get(String(id))).filter(Boolean);

  montar(alvo, html`
    <section class="banners" aria-label="Destaques da loja">
      <a class="banner banner--azul" href="#/c/controlados">
        <div><small>Receitas controladas</small><h2>Peça seu receituário e saia com a procuração e a autorização prontas</h2><span class="botao botao--claro">Ver receituários</span></div>
        <img src="assets/tipo_b.png" alt="">
      </a>
      <a class="banner banner--amarelo" href="#/c/cartao-de-visita">
        <div><small>Para o seu consultório e negócio</small><h2>Cartões de visita, papel timbrado e panfletos</h2><span class="botao">Ver ofertas</span></div>
        <img src="img/produtos/117.jpg" alt="" onerror="this.remove()">
      </a>
    </section>

    <section class="vantagens">
      <div><b>📄 Documentos na hora</b><span>Procuração e autorização oficial geradas na compra</span></div>
      <div><b>🚚 Enviamos para todo o Brasil</b><span>Ou retire na gráfica, em Belo Horizonte</span></div>
      <div><b>💬 Pagamento pelo WhatsApp</b><span>Combinamos depois de conferir o seu pedido</span></div>
      <div><b>🏥 Desde 1995</b><span>Especialistas em impressos para a área da saúde</span></div>
    </section>

    <nav class="categorias painel">
      ${MENU.map((m) => html`<a href="#/c/${m.slug}"><i aria-hidden="true">${m.icone}</i><span>${m.nome}</span></a>`)}
    </nav>

    ${prateleira("Receitas controladas", daCategoria(produtos, "controlados"), "#/c/controlados")}
    ${prateleira("Destaques", destaques)}
    ${prateleira("Atestados e formulários", daCategoria(produtos, "formularios-tecnicos").slice(0, 12), "#/c/formularios-tecnicos")}
    ${prateleira("Veterinária e pet", daCategoria(produtos, "veterinaria-petshop").slice(0, 12), "#/c/veterinaria-petshop")}
    ${prateleira("Panfletos e flyers", daCategoria(produtos, "folhetos-panfleto-flyer").slice(0, 12), "#/c/folhetos-panfleto-flyer")}
  `);
}

export function telaLista(alvo, { catalogo, rota, parametro }) {
  const todos = catalogo.produtos;
  const busca = rota === "busca";
  const base = busca ? buscar(todos, parametro) : parametro === "todos" ? todos : daCategoria(todos, parametro);
  const titulo = busca ? `Resultados para “${parametro}”`
    : MENU.find((m) => m.slug === parametro)?.nome ?? "Todos os produtos";
  let ordem = "relevancia";

  montar(alvo, html`
    <div class="lista">
      <aside class="painel filtros">
        <h3>Categorias</h3>
        <a href="#/c/todos">Todos <small>${todos.length}</small></a>
        ${MENU.map((m) => html`<a href="#/c/${m.slug}" class="${m.slug === parametro ? "ativo" : ""}">${m.nome} <small>${daCategoria(todos, m.slug).length}</small></a>`)}
      </aside>
      <section>
        <div class="painel__titulo">
          <div><h1>${titulo}</h1><small>${base.length} ${base.length === 1 ? "produto" : "produtos"}</small></div>
          <label>Ordenar por
            <select id="ordem">
              <option value="relevancia">Mais relevantes</option>
              <option value="menor">Menor preço</option>
              <option value="maior">Maior preço</option>
            </select>
          </label>
        </div>
        <div class="grade" id="grade"></div>
      </section>
    </div>`);

  const desenhar = () => {
    const lista = [...base];
    if (ordem !== "relevancia") {
      // "Sob consulta" vai sempre para o fim.
      const v = (p) => menorPreco(p) ?? (ordem === "menor" ? Infinity : -Infinity);
      lista.sort((a, b) => (ordem === "menor" ? v(a) - v(b) : v(b) - v(a)));
    }
    montar(alvo.querySelector("#grade"), lista.length ? lista.map(cartao) : html`
      <div class="painel vazio"><h2>Nada encontrado</h2>
      <p>Não achou o que precisa? A gráfica faz impressos sob medida.</p>
      <a class="botao" target="_blank" rel="noopener" href="${linkWhatsApp(`Olá! Preciso de um orçamento: ${parametro}`)}">Pedir orçamento</a></div>`);
  };

  alvo.querySelector("#ordem").addEventListener("change", (e) => { ordem = e.target.value; desenhar(); });
  desenhar();
}

export function telaProduto(alvo, { catalogo, parametro }) {
  const produto = catalogo.porSlug.get(parametro);
  if (!produto) {
    montar(alvo, html`<div class="painel vazio"><h2>Produto não encontrado</h2><a class="botao" href="#/c/todos">Ver produtos</a></div>`);
    return;
  }

  let opcao = produto.opcoes[0];
  const modelo = produto.tipo && `assets/${produto.tipo}.png`;
  const fotos = [...new Set([produto.foto, modelo].filter(Boolean))];
  const relacionados = (produto.tipo ? daCategoria(catalogo.produtos, "controlados")
    : daCategoria(catalogo.produtos, produto.categorias[0])).filter((p) => p !== produto).slice(0, 12);

  montar(alvo, html`
    <p class="trilha"><a href="#/">Início</a> › <a href="#/c/${produto.tipo ? "controlados" : "todos"}">${produto.tipo ? "Receitas controladas" : "Produtos"}</a> › ${produto.nome}</p>
    <article class="painel produto">
      <div class="galeria">
        <div class="galeria__miniaturas">${fotos.length > 1 && fotos.map((f) => html`<button data-foto="${f}"><img src="${f}" alt="Ver foto"></button>`)}</div>
        <img class="galeria__principal" id="foto" src="${fotos[0]}" alt="${produto.nome}">
      </div>
      <div class="compra">
        <h1>${produto.nome}</h1>
        <div id="preco"></div>
        <p class="compra__nota">Pagamento e frete combinados pelo WhatsApp depois da conferência do pedido.</p>
        ${produto.opcoes.length > 1 && html`
          <fieldset class="opcoes"><legend>Quantidade de blocos</legend>
            ${produto.opcoes.map((o, i) => html`<label><input type="radio" name="opcao" value="${o.sku}" ${i === 0 ? "checked" : ""}><span>${o.rotulo}</span></label>`)}
          </fieldset>`}
        <label class="quantidade">Quantidade
          <select id="qtd">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => html`<option>${n}</option>`)}</select>
        </label>
        <button class="botao botao--largo" id="comprar">Comprar agora</button>
        <button class="botao botao--suave botao--largo" id="adicionar">Adicionar ao carrinho</button>
        ${produto.tipo && html`<div class="alerta">Este item exige procuração e autorização para a Vigilância Sanitária. Elas são geradas automaticamente na finalização da compra.</div>`}
      </div>
    </article>

    <section class="painel">
      <h2>Características</h2>
      <ul class="caracteristicas" id="detalhes"></ul>
    </section>

    ${produto.tipo && html`
      <section class="painel">
        <h2>Veja como fica com os seus dados</h2>
        <p>Prévia ilustrativa. Nada é enviado: o desenho é feito no seu aparelho.</p>
        <form class="previa" id="previa">
          <div class="campos">
            <label>Nome<input name="nome" maxlength="60" placeholder="Dra. Ana Souza"></label>
            <label>Especialidade<input name="especialidade" maxlength="60" placeholder="Clínica médica"></label>
            <label>CRM / CRMV / CRO<input name="crm" maxlength="30" placeholder="CRM-MG 12345"></label>
            <label>Endereço<input name="endereco" maxlength="80" placeholder="Rua, número, bairro"></label>
            <label>Telefone e cidade<input name="contato" maxlength="60" placeholder="(31) 0000-0000 - Belo Horizonte - MG"></label>
          </div>
          <img id="previaImagem" src="${modelo}" alt="Prévia do receituário">
        </form>
      </section>`}

    ${prateleira("Você também pode precisar", relacionados)}
  `);

  const mostrarOpcao = () => {
    montar(alvo.querySelector("#preco"), preco(opcao.preco));
    montar(alvo.querySelector("#detalhes"), opcao.detalhes.length
      ? opcao.detalhes.map((d) => html`<li>${d}</li>`)
      : html`<li>Consulte os detalhes pelo WhatsApp ${LOJA.whatsappExibicao}.</li>`);
  };
  mostrarOpcao();

  alvo.querySelectorAll("[name=opcao]").forEach((r) => r.addEventListener("change", () => {
    opcao = produto.opcoes.find((o) => o.sku === r.value);
    mostrarOpcao();
  }));
  alvo.querySelectorAll("[data-foto]").forEach((b) => b.addEventListener("click", () => {
    alvo.querySelector("#foto").src = b.dataset.foto;
  }));

  const colocar = () => adicionar(opcao.sku, Number(alvo.querySelector("#qtd").value));
  alvo.querySelector("#adicionar").addEventListener("click", () => {
    colocar();
    avisar(`Adicionado ao carrinho: ${produto.nome} — ${dinheiro(opcao.preco)}`);
  });
  alvo.querySelector("#comprar").addEventListener("click", () => {
    colocar();
    location.hash = "#/checkout";
  });

  const previa = alvo.querySelector("#previa");
  if (previa) {
    let espera;
    previa.addEventListener("submit", (e) => e.preventDefault());
    previa.addEventListener("input", () => {
      clearTimeout(espera);
      espera = setTimeout(async () => {
        const { desenharReceituario } = await import("../documentos.js");
        const tela = await desenharReceituario(produto.tipo, Object.fromEntries(new FormData(previa)));
        previa.querySelector("#previaImagem").src = tela.toDataURL("image/jpeg", 0.8);
      }, 300);
    });
  }
}
