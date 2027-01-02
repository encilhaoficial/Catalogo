import { CONFIG } from "./config.js";
import { linkWhatsApp } from "./ui.js";

const formatoMoeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function criarCarrinho() {
  const botaoAbrir = document.getElementById("abrir-carrinho");
  const botaoFechar = document.getElementById("fechar-carrinho");
  const drawer = document.getElementById("carrinho-drawer");
  const overlay = document.getElementById("carrinho-overlay");
  const itensContainer = document.getElementById("carrinho-itens");
  const rodape = document.getElementById("carrinho-rodape");
  const contador = document.getElementById("contador-carrinho");

  let itens = carregar();
  let cep = carregarCep();

  function carregarCep() {
    try {
      return localStorage.getItem("encilha-carrinho-cep") ?? "";
    } catch (_) {
      return "";
    }
  }

  function salvarCep(valor) {
    cep = valor;
    try {
      localStorage.setItem("encilha-carrinho-cep", valor);
    } catch (_) {
      // O CEP continua disponível nesta sessão mesmo sem armazenamento.
    }
  }

  function formatarCep(valor) {
    const digitos = String(valor).replace(/\D/g, "").slice(0, 8);
    return digitos.length > 5
      ? `${digitos.slice(0, 5)}-${digitos.slice(5)}`
      : digitos;
  }

  function salvar() {
    try {
      localStorage.setItem("encilha-carrinho", JSON.stringify(itens));
    } catch (_) {
      // O carrinho continua funcionando nesta sessão mesmo sem armazenamento.
    }
  }

  function carregar() {
    try {
      const salvo = JSON.parse(localStorage.getItem("encilha-carrinho") ?? "[]");
      return Array.isArray(salvo) ? salvo.filter((item) =>
        item && item.slug && item.nome && Number.isInteger(item.quantidade) && item.quantidade > 0
      ) : [];
    } catch (_) {
      return [];
    }
  }

  function abrir() {
    overlay.hidden = false;
    drawer.classList.add("aberto");
    drawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("carrinho-aberto");
    botaoFechar.focus();
  }

  function fechar() {
    drawer.classList.remove("aberto");
    drawer.setAttribute("aria-hidden", "true");
    overlay.hidden = true;
    document.body.classList.remove("carrinho-aberto");
    botaoAbrir.focus();
  }

  function alterarQuantidade(slug, diferenca) {
    const item = itens.find((produto) => produto.slug === slug);
    if (!item) return;
    item.quantidade += diferenca;
    if (item.quantidade < 1) itens = itens.filter((produto) => produto.slug !== slug);
    salvar();
    renderizar();
  }

  function remover(slug) {
    itens = itens.filter((produto) => produto.slug !== slug);
    salvar();
    renderizar();
  }

  function renderizar() {
    const quantidadeTotal = itens.reduce((total, item) => total + item.quantidade, 0);
    contador.textContent = String(quantidadeTotal);
    botaoAbrir.setAttribute(
      "aria-label",
      `Abrir carrinho, ${quantidadeTotal} ${quantidadeTotal === 1 ? "item" : "itens"}`,
    );

    if (!itens.length) {
      const vazio = document.createElement("p");
      vazio.className = "carrinho-vazio";
      vazio.textContent = "Seu carrinho está vazio.";
      itensContainer.replaceChildren(vazio);
      rodape.replaceChildren();
      return;
    }

    const linhas = itens.map((item) => {
      const linha = document.createElement("article");
      linha.className = "carrinho-item";

      const info = document.createElement("div");
      info.className = "carrinho-item-info";
      const nome = document.createElement("strong");
      nome.textContent = item.nome;
      const preco = document.createElement("span");
      preco.textContent = item.preco === null
        ? CONFIG.textoSemPreco
        : `${item.precoAPartir ? "A partir de " : ""}${formatoMoeda.format(item.preco)}`;
      info.append(nome, preco);

      const controles = document.createElement("div");
      controles.className = "carrinho-controles";
      const menos = document.createElement("button");
      menos.type = "button";
      menos.textContent = "−";
      menos.setAttribute("aria-label", `Diminuir quantidade de ${item.nome}`);
      menos.addEventListener("click", () => alterarQuantidade(item.slug, -1));
      const quantidade = document.createElement("span");
      quantidade.textContent = String(item.quantidade);
      quantidade.setAttribute("aria-label", `Quantidade: ${item.quantidade}`);
      const mais = document.createElement("button");
      mais.type = "button";
      mais.textContent = "+";
      mais.setAttribute("aria-label", `Aumentar quantidade de ${item.nome}`);
      mais.addEventListener("click", () => alterarQuantidade(item.slug, 1));
      const excluir = document.createElement("button");
      excluir.type = "button";
      excluir.className = "carrinho-remover";
      excluir.textContent = "Remover";
      excluir.addEventListener("click", () => remover(item.slug));
      controles.append(menos, quantidade, mais, excluir);

      linha.append(info, controles);
      return linha;
    });
    itensContainer.replaceChildren(...linhas);

    const temOrcamento = itens.some((item) =>
      item.preco === null || item.precoAPartir
    );
    const mensagem = criarMensagem(temOrcamento);
    const botaoWhatsApp = document.createElement("a");
    botaoWhatsApp.className = "btn carrinho-whatsapp";
    botaoWhatsApp.href = linkWhatsApp(mensagem);
    botaoWhatsApp.target = "_blank";
    botaoWhatsApp.rel = "noopener";
    botaoWhatsApp.textContent = temOrcamento
      ? "Consultar orçamento no WhatsApp"
      : "Finalizar pedido no WhatsApp";

    const cepContainer = document.createElement("div");
    cepContainer.className = "carrinho-cep";
    const cepLabel = document.createElement("label");
    cepLabel.htmlFor = "carrinho-cep";
    cepLabel.textContent = "CEP para cálculo do frete";
    const cepInput = document.createElement("input");
    cepInput.id = "carrinho-cep";
    cepInput.type = "text";
    cepInput.inputMode = "numeric";
    cepInput.autocomplete = "postal-code";
    cepInput.placeholder = "00000-000";
    cepInput.maxLength = 9;
    cepInput.value = formatarCep(cep);
    cepInput.addEventListener("input", () => {
      cepInput.value = formatarCep(cepInput.value);
      salvarCep(cepInput.value);
      botaoWhatsApp.href = linkWhatsApp(criarMensagem(temOrcamento));
    });
    cepContainer.append(cepLabel, cepInput);

    if (temOrcamento) {
      rodape.replaceChildren(cepContainer, botaoWhatsApp);
    } else {
      const subtotal = itens.reduce(
        (total, item) => total + item.preco * item.quantidade,
        0,
      );
      const subtotalEl = document.createElement("div");
      subtotalEl.className = "carrinho-subtotal";
      subtotalEl.append(
        document.createTextNode("Subtotal"),
        Object.assign(document.createElement("strong"), {
          textContent: formatoMoeda.format(subtotal),
        }),
      );
      const frete = document.createElement("p");
      frete.className = "carrinho-frete";
      frete.append(document.createTextNode("Frete será calculado no WhatsApp"));
      const ajudaFrete = document.createElement("span");
      ajudaFrete.className = "carrinho-frete-ajuda";
      ajudaFrete.textContent = "?";
      ajudaFrete.title = "Informe o CEP e finalize pelo WhatsApp para calcular o frete.";
      ajudaFrete.setAttribute(
        "aria-label",
        "Informe o CEP e finalize pelo WhatsApp para calcular o frete.",
      );
      frete.append(ajudaFrete);
      rodape.replaceChildren(subtotalEl, frete, cepContainer, botaoWhatsApp);
    }
  }

  function criarMensagem(comOrcamento) {
    const linhas = itens.map((item) => {
      const preco = item.preco === null
        ? CONFIG.textoSemPreco
        : `${item.quantidade} × ${formatoMoeda.format(item.preco)} = ${formatoMoeda.format(item.preco * item.quantidade)}`;
      return `• ${item.nome}${item.quantidade > 1 ? ` (${item.quantidade} unidades)` : ""}${comOrcamento ? "" : ` — ${preco}`}`;
    });

    const cepFormatado = formatarCep(cep);
    const informacaoCep = cepFormatado ? `\nCEP para o frete: ${cepFormatado}` : "";

    if (comOrcamento) {
      return `Olá! Tenho interesse nestes itens do catálogo:\n${linhas.join("\n")}\n\nQual seria o orçamento total?${informacaoCep}`;
    }

    const subtotal = itens.reduce(
      (total, item) => total + item.preco * item.quantidade,
      0,
    );
    return `Olá! Gostaria de fechar este pedido:\n${linhas.join("\n")}\n\nSubtotal: ${formatoMoeda.format(subtotal)}${informacaoCep}\nFrete será calculado no WhatsApp`;
  }

  function adicionar(produto) {
    const existente = itens.find((item) => item.slug === produto.slug);
    if (existente) {
      existente.quantidade += 1;
      existente.preco = produto.preco;
      existente.precoAPartir = produto.precoAPartir;
    } else {
      itens.push({
        slug: produto.slug,
        nome: produto.nome,
        preco: produto.preco,
        precoAPartir: produto.precoAPartir,
        quantidade: 1,
      });
    }
    salvar();
    renderizar();
  }

  botaoAbrir.addEventListener("click", abrir);
  botaoFechar.addEventListener("click", fechar);
  overlay.addEventListener("click", fechar);
  document.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape" && drawer.classList.contains("aberto")) fechar();
  });

  renderizar();
  return { adicionar, abrir };
}
