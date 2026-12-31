// Links da matéria: edição local, com preservação da seleção e da rolagem.
function inicializarIdentificadorDeLinks() {
    const editor = document.getElementById("editor");
    if (!editor || editor.dataset.linksInicializados === "2") return;
    editor.dataset.linksInicializados = "2";

    const estilo = document.createElement("style");
    estilo.textContent = `
        #editor a { color: #dc2626; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 2px; cursor: pointer; }
        #editor a:hover { color: #b91c1c; }
        #identificadorLink, #monInserirLinkFlutuante {
            position: fixed; z-index: 9999; display: none;
            max-width: min(420px, calc(100vw - 20px));
            padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 10px;
            background: #fff; box-shadow: 0 10px 25px rgba(0,0,0,.13);
            font-size: 12px; line-height: 1.4;
        }
        .dark #identificadorLink, .dark #monInserirLinkFlutuante {
            background: #1f2937; color: #f3f4f6; border-color: #374151;
        }
        #identificadorLinkEndereco { display: block; overflow: hidden; max-width: 380px; text-overflow: ellipsis; white-space: nowrap; color: #475569; }
        .dark #identificadorLinkEndereco { color: #e2e8f0; }
        #identificadorLinkRemover { margin-top: 8px; padding: 0; border: 0; background: transparent; color: #dc2626; font-size: 12px; font-weight: 600; cursor: pointer; }
        .dark #identificadorLinkRemover { color: #f87171; }
        #monLinkFerramentas { display: flex; justify-content: flex-end; margin-bottom: 8px; }
        #monInserirLink, #monInserirLinkFlutuante {
            color: #fff; background: #0f172a; border: 1px solid #0f172a;
            border-radius: 8px; padding: 7px 12px; font-size: 12px; font-weight: 600; cursor: pointer;
        }
        #monInserirLink:hover, #monInserirLinkFlutuante:hover { background: #334155; }
        .dark #monInserirLinkFlutuante { background: #334155; color: #fff; border-color: #334155; }
        #monInserirLink:focus-visible, #monInserirLinkFlutuante:focus-visible { outline: 2px solid #64748b; outline-offset: 3px; }
    `;
    document.head.appendChild(estilo);

    const barra = document.createElement("div");
    barra.id = "monLinkFerramentas";
    const inserir = document.createElement("button");
    inserir.type = "button";
    inserir.id = "monInserirLink";
    inserir.textContent = "Inserir link";
    inserir.title = "Selecione o texto e insira um link (Ctrl+K)";
    barra.appendChild(inserir);
    editor.before(barra);

    const flutuante = document.createElement("button");
    flutuante.type = "button";
    flutuante.id = "monInserirLinkFlutuante";
    flutuante.textContent = "Inserir link";
    flutuante.style.display = "none";
    document.body.appendChild(flutuante);

    const identificador = document.createElement("div");
    identificador.id = "identificadorLink";
    identificador.style.display = "none";
    const endereco = document.createElement("span");
    endereco.id = "identificadorLinkEndereco";
    const remover = document.createElement("button");
    remover.type = "button";
    remover.id = "identificadorLinkRemover";
    remover.textContent = "Remover link";
    identificador.append(endereco, remover);
    document.body.appendChild(identificador);

    let linkAtual = null;
    let esconderTimeout = null;
    let selecaoSalva = null;
    let operando = false;

    function capturarRolagem() {
        const elementos = [];
        for (let no = editor; no; no = no.parentElement) {
            elementos.push({ no, x: no.scrollLeft, y: no.scrollTop });
        }
        return { elementos, x: window.scrollX, y: window.scrollY };
    }
    function restaurarRolagem(estado) {
        for (const {no,x,y} of estado.elementos) {
            if (no.scrollLeft !== x) no.scrollLeft = x;
            if (no.scrollTop !== y) no.scrollTop = y;
        }
        if (window.scrollX !== estado.x || window.scrollY !== estado.y) {
            window.scrollTo({left: estado.x, top: estado.y, behavior: "instant"});
        }
    }
    function posicionarCursor(range, rolagem) {
        // O foco simples no contenteditable pode levar a página ao início.
        // Preserva o cursor no trecho editado e restaura qualquer rolagem residual.
        try { editor.focus({preventScroll: true}); }
        catch (_) { editor.focus(); }
        const sel = window.getSelection();
        if (sel && range) { sel.removeAllRanges(); sel.addRange(range); }
        restaurarRolagem(rolagem);
    }
    function emitirEdicao() {
        editor.dispatchEvent(new Event("input", {bubbles:true}));
    }
    function esconderIdentificador() {
        clearTimeout(esconderTimeout);
        identificador.style.display = "none";
        linkAtual = null;
    }
    function posicionarPopup(popup, rect) {
        popup.style.display = "block";
        const largura = popup.offsetWidth || 150;
        const altura = popup.offsetHeight || 36;
        const left = Math.max(10, Math.min(rect.left, window.innerWidth - largura - 10));
        const top = rect.bottom + altura + 10 <= window.innerHeight
            ? rect.bottom + 8
            : Math.max(10, rect.top - altura - 8);
        popup.style.left = left + "px";
        popup.style.top = top + "px";
    }
    function mostrarLink(link) {
        if (!link || !editor.contains(link) || !link.getAttribute("href")) return;
        clearTimeout(esconderTimeout);
        linkAtual = link;
        const href = link.getAttribute("href");
        try { endereco.textContent = new URL(href, window.location.href).href; }
        catch (_) { endereco.textContent = href; }
        endereco.title = endereco.textContent;
        posicionarPopup(identificador, link.getBoundingClientRect());
    }
    function esconderLinkComAtraso() {
        clearTimeout(esconderTimeout);
        esconderTimeout = setTimeout(() => {
            if (!identificador.matches(":hover") && !identificador.contains(document.activeElement))
                esconderIdentificador();
        },180);
    }

    function rangeValido(range) {
        return !!range && !range.collapsed && editor.contains(range.startContainer)
            && editor.contains(range.endContainer) && !!range.toString().trim();
    }
    function rangeAtual() {
        const sel = window.getSelection();
        if (!sel || !sel.rangeCount) return null;
        const range = sel.getRangeAt(0);
        return rangeValido(range) ? range.cloneRange() : null;
    }
    const bloco = "p,div,li,h1,h2,h3,h4,h5,h6,blockquote,pre,td,th,figcaption,section,article,ul,ol,table,figure,hr";
    function blocoDe(no) {
        const elemento = no.nodeType === Node.ELEMENT_NODE ? no : no.parentElement;
        return elemento?.closest(bloco);
    }
    function validarTrecho(range) {
        if (!rangeValido(range)) return "Selecione primeiro uma palavra ou trecho do texto da matéria.";
        if (blocoDe(range.startContainer) !== blocoDe(range.endContainer))
            return "Selecione um trecho dentro de um único parágrafo ou bloco de texto.";
        const fragmento = range.cloneContents();
        if (fragmento.querySelector(bloco + ",img,video,audio,iframe,object,embed,[contenteditable='false']"))
            return "Selecione somente texto dentro de um único parágrafo.";
        if ([...editor.querySelectorAll("a")].some(a => range.intersectsNode(a)))
            return "Esse trecho já contém um link. Remova o link existente antes de inserir outro.";
        return "";
    }
    function atualizarSelecao() {
        if (operando) return;
        const atual = rangeAtual();
        if (atual) {
            selecaoSalva = atual;
            if (validarTrecho(atual)) {
                flutuante.style.display = "none";
                return;
            }
            esconderIdentificador();
            if (typeof atual.getBoundingClientRect === "function") {
                const rect = atual.getBoundingClientRect();
                if (rect.width && rect.height && rect.bottom >= 0 && rect.top < window.innerHeight)
                    posicionarPopup(flutuante,rect);
                else flutuante.style.display = "none";
            }
        } else {
            flutuante.style.display = "none";
            if (document.activeElement !== inserir && document.activeElement !== flutuante)
                selecaoSalva = null;
        }
    }
    function normalizarEndereco(valor) {
        let texto = String(valor ?? "").trim();
        if (!texto || /\s/.test(texto)) return null;
        // Aceita domínio digitado sem protocolo, mas nunca protocolos executáveis.
        if (!/^[a-z][a-z\d+.-]*:/i.test(texto) && /^[^/?#]+\.[^/?#]+(?:[/?#]|$)/u.test(texto))
            texto = "https://" + texto;
        try {
            const url = new URL(texto);
            if (!["http:", "https:"].includes(url.protocol) || !url.hostname || url.username || url.password)
                return null;
            return url.href;
        } catch (_) { return null; }
    }
    function inserirLink() {
        if (operando) return;
        const range = rangeAtual() || selecaoSalva;
        const erro = validarTrecho(range);
        if (erro) { alert(erro); return; }
        const rolagem = capturarRolagem();
        operando = true;
        flutuante.style.display = "none";
        esconderIdentificador();
        try {
            const digitado = window.prompt("Cole o endereço do link (URL):", "https://");
            if (digitado === null) {
                posicionarCursor(range,rolagem);
                return;
            }
            const href = normalizarEndereco(digitado);
            if (!href) {
                alert("Informe um endereço válido, começando com https:// ou http://.");
                posicionarCursor(range,rolagem);
                return;
            }
            const erroAtual = validarTrecho(range);
            if (erroAtual) { alert(erroAtual); return; }
            const link = document.createElement("a");
            link.href = href;
            link.appendChild(range.extractContents());
            range.insertNode(link);

            const cursor = document.createRange();
            cursor.selectNodeContents(link);
            cursor.collapse(false);
            posicionarCursor(cursor,rolagem);
            selecaoSalva = null;
            emitirEdicao();
            restaurarRolagem(rolagem);
        } finally {
            operando = false;
        }
    }
    function removerLink(event) {
        event.preventDefault();
        event.stopPropagation();
        const link = linkAtual;
        if (!link || !editor.contains(link) || !link.parentNode) { esconderIdentificador(); return; }
        const rolagem = capturarRolagem();
        operando = true;
        try {
            const pai = link.parentNode;
            const indice = [...pai.childNodes].indexOf(link);
            const filhos = [...link.childNodes];
            // Desembrulha a âncora, mantendo negritos, itálicos e outros filhos.
            const fragmento = document.createDocumentFragment();
            for (const filho of filhos) fragmento.appendChild(filho);
            pai.replaceChild(fragmento,link);
            esconderIdentificador();
            flutuante.style.display = "none";
            selecaoSalva = null;
            const cursor = document.createRange();
            cursor.setStart(pai, indice + filhos.length);
            cursor.collapse(true);
            posicionarCursor(cursor,rolagem);
            emitirEdicao();
            restaurarRolagem(rolagem);
        } finally {
            operando = false;
        }
    }

    function ancoraDoEvento(event) {
        return event.target?.closest?.("a");
    }
    editor.addEventListener("mouseover", event => {
        const link = ancoraDoEvento(event);
        if (link && !rangeAtual()) mostrarLink(link);
    });
    editor.addEventListener("mouseout", event => {
        const link = ancoraDoEvento(event);
        if (!link || (event.relatedTarget instanceof Node && link.contains(event.relatedTarget))) return;
        esconderLinkComAtraso();
    });
    editor.addEventListener("click", event => {
        const link = ancoraDoEvento(event);
        if (!link || !editor.contains(link)) return;
        if (event.ctrlKey || event.metaKey) return;
        // Clique normal dentro do editor mostra o endereço, sem navegar para fora.
        event.preventDefault();
        if (!rangeAtual()) mostrarLink(link);
    });
    identificador.addEventListener("mouseenter", () => clearTimeout(esconderTimeout));
    identificador.addEventListener("mouseleave", esconderLinkComAtraso);

    // Não deixa o clique do botão destruir a seleção de texto nem mover o foco.
    for (const botao of [inserir,flutuante,remover]) {
        botao.addEventListener("mousedown", event => {
            if (event.button === 0) event.preventDefault();
        });
    }
    remover.addEventListener("click",removerLink);
    inserir.addEventListener("click",inserirLink);
    flutuante.addEventListener("click",inserirLink);
    editor.addEventListener("keydown", event => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
            event.preventDefault();
            inserirLink();
        }
    });
    document.addEventListener("selectionchange",atualizarSelecao);
    editor.addEventListener("mouseup",atualizarSelecao);
    editor.addEventListener("keyup",atualizarSelecao);
    editor.addEventListener("input", () => {
        if (!operando) {
            selecaoSalva = null;
            flutuante.style.display = "none";
            esconderIdentificador();
        }
    });
    // Limpa atalhos de seleção entre matérias; não reposiciona a página ao rolar.
    new MutationObserver(() => {
        // Uma nova matéria pode substituir todo o HTML. Descarte a seleção anterior.
        selecaoSalva = null;
        flutuante.style.display = "none";
        if (linkAtual && !editor.contains(linkAtual)) esconderIdentificador();
    }).observe(editor,{childList:true,subtree:true});
    window.addEventListener("scroll",() => {
        esconderIdentificador();
        flutuante.style.display = "none";
    },{passive:true,capture:true});
    window.addEventListener("resize",() => {
        esconderIdentificador();
        flutuante.style.display = "none";
    });
    document.addEventListener("pointerdown",event => {
        if (!editor.contains(event.target) && !barra.contains(event.target)
            && !identificador.contains(event.target) && event.target !== flutuante) {
            esconderIdentificador();
            flutuante.style.display = "none";
            selecaoSalva = null;
        }
    });
}

inicializarIdentificadorDeLinks();
