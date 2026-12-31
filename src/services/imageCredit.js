// Extrai somente créditos explicitamente associados à imagem escolhida.
// Não usa autor da notícia, domínio, nome do arquivo ou texto gerado por IA.
const clean = value => typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";

function urlImagem(value, base) {
    if (typeof value !== "string" || !value.trim()) return null;
    try {
        const u = new URL(value, base);
        if (!["http:", "https:"].includes(u.protocol)) return null;
        // Variações do mesmo arquivo redimensionado pelo WordPress.
        return u.origin + u.pathname.replace(/-\d{2,5}x\d{2,5}(?=\.[a-z0-9]+$)/i, "");
    } catch { return null; }
}

function urlsDoElemento(elemento) {
    const urls = ["src", "data-src", "data-lazy-src", "data-original", "data-image",
        "data-url", "data-filename"].map(a => elemento.getAttribute(a)).filter(Boolean);
    for (const atributo of ["srcset", "data-srcset"]) {
        const valor = elemento.getAttribute(atributo);
        if (valor) urls.push(...valor.split(",").map(s => s.trim().split(/\s+/)[0]));
    }
    return urls;
}

function formatarCredito(valor, explicito = false) {
    const texto = clean(valor);
    if (!texto) return "";
    const prefixo = /(?:^|[\s([–—|;])(?:cr[eé]dito(?:s)?(?:\s+(?:da\s+imagem|da\s+foto|fotogr[aá]fico[s]?))?|foto(?:s|grafia[s]?)?|photo\s+credit|fot[oó]grafo(?:a)?)(?:\s*[:：–—-]\s*|\s+por\s+)/iu;
    const marcador = texto.match(prefixo);
    if (!marcador && !explicito) return "";
    let credito = marcador ? texto.slice(marcador.index + marcador[0].length) : texto;
    credito = clean(credito.replace(/\)\s*$/, "").replace(/^[:\s–—-]+/, ""));
    // Rejeita campos longos/descritivos ou texto sem atribuição.
    if (!credito || credito.length > 180 || !/\p{L}/u.test(credito)) return "";
    return "Foto: " + credito;
}

const seletorCredito = [
    "[itemprop='creditText']", "[itemprop='creator']",
    ".photo-credit", ".photo-credits", ".image-credit", ".image-credits",
    ".photographer", ".foto-credito", ".credito-foto", ".credito-imagem",
    ".credito", ".creditos", ".field--name-field-credito", ".field-name-field-credito",
    "[data-photo-credit]", "[data-credit]", "[data-photographer]"
].join(",");

function textoCredito(elemento, explicito = false) {
    for (const attr of ["data-photo-credit", "data-credit", "data-photographer"]) {
        const credito = formatarCredito(elemento.getAttribute(attr), true);
        if (credito) return credito;
    }
    return formatarCredito(elemento.getAttribute("content") || elemento.textContent, explicito);
}

function creditoDoContainer(container) {
    for (const elemento of container.querySelectorAll(seletorCredito)) {
        const credito = textoCredito(elemento, true);
        if (credito) return credito;
    }
    const creditoProprio = textoCredito(container);
    // O container inteiro só será usado se for uma legenda ou crédito.
    if (container.matches("figcaption, .wp-caption-text, .wp-element-caption, .image-caption, .foto-legenda, .legenda, [itemprop='caption']")) {
        if (creditoProprio) return creditoProprio;
    }
    for (const legenda of container.querySelectorAll("figcaption, .wp-caption-text, .wp-element-caption, .image-caption, .foto-legenda, .legenda, [itemprop='caption']")) {
        const credito = textoCredito(legenda);
        if (credito) return credito;
    }
    return "";
}

function nomeCriador(valor) {
    if (typeof valor === "string") return clean(valor);
    if (Array.isArray(valor)) return valor.map(nomeCriador).filter(Boolean).join(" / ");
    if (valor && typeof valor === "object") return clean(valor.name);
    return "";
}

function creditoEstruturado(document, corresponde) {
    // schema.org ImageObject, sem usar o autor de NewsArticle/Article.
    const visitar = obj => {
        if (!obj || typeof obj !== "object") return "";
        if (Array.isArray(obj)) {
            for (const item of obj) { const c = visitar(item); if (c) return c; }
            return "";
        }
        const tipos = [obj["@type"]].flat();
        if (tipos.includes("ImageObject")) {
            const urls = [obj.contentUrl, obj.url, obj["@id"]].flat();
            if (urls.some(valor => typeof valor === "string" && corresponde(valor))) {
                const credito = formatarCredito(obj.creditText, true) ||
                    formatarCredito(nomeCriador(obj.creator), true) ||
                    formatarCredito(obj.caption);
                if (credito) return credito;
            }
        }
        for (const item of Object.values(obj)) {
            const c = visitar(item);
            if (c) return c;
        }
        return "";
    };
    for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
        try {
            const credito = visitar(JSON.parse(script.textContent));
            if (credito) return credito;
        } catch { /* Metadado inválido: não infere autoria. */ }
    }
    return "";
}

function extrairCreditoImagem(document, imagem, base) {
    const selecionada = urlImagem(imagem, base);
    if (!selecionada) return "";
    const corresponde = valor => urlImagem(valor, base) === selecionada;
    const escopo = "figure, .wp-caption, .capa-materia, .imagem-destacada, .featured-image, .article-image, .image-wrapper, .image-container, .field--type-image, .field-name-field-imagem, [itemprop='image']";
    for (const elemento of document.querySelectorAll("img, picture source")) {
        if (!urlsDoElemento(elemento).some(corresponde)) continue;
        const img = elemento.tagName === "IMG" ? elemento : elemento.closest("picture")?.querySelector("img") || elemento;
        for (const el of new Set([elemento, img])) {
            const direto = textoCredito(el) || formatarCredito(el.getAttribute("alt")) || formatarCredito(el.getAttribute("title"));
            if (direto) return direto;
        }
        // Somente o container que contém a foto selecionada, não o artigo inteiro.
        for (let container = img.parentElement; container && !container.matches("article, main, body, html"); container = container.parentElement) {
            if (!container.matches(escopo)) continue;
            if (container.querySelectorAll("img").length > 1) break;
            const credito = creditoDoContainer(container);
            if (credito) return credito;
            const adjacente = container.nextElementSibling;
            if (adjacente && !adjacente.querySelector("img") && (
                adjacente.matches(seletorCredito) || adjacente.matches("figcaption, .wp-caption-text, .image-caption, .foto-legenda, .legenda")
            )) {
                const c = textoCredito(adjacente, adjacente.matches(seletorCredito));
                if (c) return c;
            }
        }
        // Imagens simples sem figure: somente um crédito imediatamente adjacente.
        const adj = (img.closest("picture") || img).nextElementSibling;
        if (adj && !adj.querySelector("img") && adj.matches("p, span, small, figcaption, div")) {
            const credito = textoCredito(adj, adj.matches(seletorCredito));
            if (credito) return credito;
        }
    }
    return creditoEstruturado(document, corresponde);
}

module.exports = { extrairCreditoImagem };
