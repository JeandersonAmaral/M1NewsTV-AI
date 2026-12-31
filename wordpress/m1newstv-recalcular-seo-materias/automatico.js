(() => {
    "use strict";
    const cfg = window.M1NewsTVSeoAuto, reader = window.M1NewsTVSeoReader;
    const el = name => document.getElementById("m1n-seo-auto" + (name ? "-" + name : ""));
    if (!cfg || !reader || !el("") || !el("frame") || window.top !== window) return;
    const frame = el("frame"), status = el("status"), toggle = el("toggle"),
        runButton = el("run"), refresh = el("refresh"), details = el("details");
    const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
    const key = "m1newstv-seo-auto-v1:" + location.pathname + ":" + cfg.user;
    let enabled = false, running = false;
    try { enabled = localStorage.getItem(key) === "on"; } catch (_) {}
    el("").style.display = "";
    function setEnabled(value) {
        enabled = value;
        try { localStorage.setItem(key, value ? "on" : "off"); } catch (_) {}
        update();
    }
    function update() {
        toggle.textContent = enabled ? "Desativar análise automática" : "Ativar análise automática";
        runButton.hidden = !enabled;
        runButton.disabled = running;
    }
    function show(message, extra = "") {
        status.textContent = message;
        details.textContent = extra;
        details.hidden = !extra;
    }
    function idsVisible() {
        return [...new Set([...document.querySelectorAll("#the-list > tr[id^='post-']")]
            .map(row => Number(row.id.slice(5))).filter(id => Number.isSafeInteger(id) && id > 0))].slice(0, 100);
    }
    // Não abre editores em paralelo, inclusive quando há duas abas da lista.
    async function exclusive(callback) {
        if (navigator.locks?.request) {
            return navigator.locks.request(key + ":lock", { ifAvailable: true }, lock => {
                if (!lock) { show("Outra aba está analisando as matérias."); return; }
                return callback();
            });
        }
        // Navegadores sem Web Locks não iniciam um job automático concorrente.
        // O botão manual continua disponível na página Ferramentas.
        show("Este navegador não oferece o bloqueio entre abas necessário.", "Use Chrome/Edge atualizado ou Ferramentas → M1NewsTV — SEO de Matérias.");
    }
    async function rpc(id, mode, args = {}) {
        const data = new URLSearchParams({action:cfg.action, nonce:cfg.nonce, id:String(id), mode, ...args});
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 45000);
        try {
            const response = await fetch(cfg.ajax, {method:"POST", credentials:"same-origin", body:data, cache:"no-store", signal:controller.signal});
            const json = await response.json();
            if (!response.ok || !json.success) throw new Error(typeof json.data === "string" ? json.data : "Falha na comunicação com o WordPress.");
            return json.data;
        } finally { clearTimeout(timeout); }
    }
    function open(row) {
        return new Promise((resolve, reject) => {
            let url;
            try {
                url = new URL(row.url, location.href);
                if (url.origin !== location.origin || !url.pathname.endsWith("/post.php") ||
                    Number(url.searchParams.get("post")) !== row.id || url.searchParams.get("action") !== "edit") throw Error("URL do editor inesperada.");
            } catch (e) { reject(e); return; }
            const timeout = setTimeout(() => {
                frame.removeEventListener("load", loaded);
                reject(Error("Tempo limite ao abrir o editor."));
            }, 40000);
            function loaded() {
                clearTimeout(timeout);
                frame.removeEventListener("load", loaded);
                try {
                    const current = new URL(frame.contentWindow.location.href);
                    if (current.origin !== location.origin || !current.pathname.endsWith("/post.php") ||
                        Number(current.searchParams.get("post")) !== row.id) throw Error("O editor não carregou a matéria correta.");
                    resolve(frame.contentWindow);
                } catch (e) { reject(e); }
            }
            frame.addEventListener("load", loaded);
            frame.src = url.href;
        });
    }
    async function analyze(row, win) {
        const deadline = Date.now() + 45000;
        let latest = {seo:0, readability:0}, fingerprint = "", stable = 0;
        while (Date.now() < deadline) {
            const values = reader.capture(win, win.document, row.id, row.keyword);
            if (values) {
                const missing = reader.missing(row, values);
                const now = missing.seo + ":" + missing.readability;
                if (now !== fingerprint) { fingerprint = now; stable = Date.now(); latest = {seo:0,readability:0}; }
                if ((missing.seo || missing.readability) && Date.now() - stable >= 1800) {
                    latest = missing;
                    if ((row.seo || latest.seo) && (row.readability || latest.readability)) return latest;
                } else if (!missing.seo && !missing.readability) {
                    latest = {seo:0,readability:0};
                }
            }
            await delay(300);
        }
        // Só notas positivas e estáveis; uma análise pode estar desabilitada.
        if (latest.seo || latest.readability) return latest;
        throw Error("O Yoast não disponibilizou uma pontuação nova no prazo. Nada foi gravado.");
    }

    async function syncColumns(ids) {
        if (!ids.length) return;
        // Atualiza apenas as células do Yoast com o HTML gerado pelo próprio
        // WordPress; não inventa classes de cor nem recarrega a tela inteira.
        const url = new URL(location.href);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 20000);
        try {
            const result = await fetch(url.href, { credentials: "same-origin", cache: "no-store", signal: controller.signal });
            if (!result.ok || new URL(result.url || url.href).origin !== location.origin) return;
            const parsed = new DOMParser().parseFromString(await result.text(), "text/html");
            for (const id of ids) {
                for (const col of ["column-wpseo-score", "column-wpseo-score-readability"]) {
                    const selector = "#post-" + id + " td." + col;
                    const old = document.querySelector(selector), fresh = parsed.querySelector(selector);
                    if (!old || !fresh) continue;
                    fresh.querySelectorAll("script,iframe,object,embed,form").forEach(n => n.remove());
                    fresh.querySelectorAll("*").forEach(n => {
                        for (const a of [...n.attributes]) if (/^on/i.test(a.name)) n.removeAttribute(a.name);
                    });
                    old.replaceChildren(...Array.from(fresh.childNodes, n => document.importNode(n, true)));
                    if (fresh.getAttribute("title") !== null) old.setAttribute("title", fresh.getAttribute("title"));
                    else old.removeAttribute("title");
                }
            }
        } catch (_) {
            // O resultado já foi salvo. O botão "Atualizar lista" fica disponível.
        } finally { clearTimeout(timer); }
    }
    async function process() {
        if (!enabled || running || document.visibilityState === "hidden") return;
        running = true;
        update();
        try {
            await exclusive(async () => {
                if (!enabled || document.visibilityState === "hidden") return;
                const ids = idsVisible();
                if (!ids.length) { show("Nenhuma matéria nesta página."); return; }
                show("Verificando pontuações pendentes...");
                const queue = await rpc(0, "queue", { ids: ids.join(",") });
                const rows = Array.isArray(queue.rows) ? queue.rows.filter(r => ids.includes(r.id)).slice(0, Number(cfg.limit) || 5) : [];
                if (!rows.length) {
                    show(queue.locked ? "Matérias em edição serão verificadas depois." : "Sem pontuações pendentes nesta página.");
                    return;
                }
                let ok = 0, failed = 0, processed = 0;
                const updated = [], errors = [];
                for (const item of rows) {
                    if (!enabled || document.visibilityState === "hidden") break;
                    let row = item;
                    try {
                        row = await rpc(item.id, "auto_check");
                        show("Analisando " + (processed + 1) + "/" + rows.length + ": " + row.title);
                        if (!row.seo || !row.readability || row.index_match === false) {
                            const values = !row.seo || !row.readability ? await analyze(row, await open(row)) : {seo:0, readability:0};
                            // Se o usuário desativou enquanto a análise rodava, não salva.
                            if (!enabled) break;
                            await rpc(row.id, "save", {
                                fingerprint: row.fingerprint,
                                seo: String(values.seo), readability: String(values.readability)
                            });
                        }
                        const verified = await rpc(row.id, "check");
                        updated.push(row.id);
                        if (verified.seo && verified.readability && verified.index_match === true) ok++;
                        else { failed++; errors.push(row.title + ": pontuação ou índice ainda pendente."); }
                    } catch (e) {
                        failed++;
                        errors.push((row.title || "Post #" + row.id) + ": " + (e.message || "Não foi possível analisar."));
                    } finally {
                        frame.src = "about:blank";
                    }
                    processed++;
                    await delay(650);
                }
                refresh.hidden = !updated.length;
                await syncColumns(updated);
                const remaining = Math.max(0, Number(queue.pending || 0) - ok);
                show((enabled ? "Análise concluída: " : "Análise interrompida: ") + ok + " confirmada(s), " + failed +
                    " pendente(s) nesta rodada." + (remaining ? " Restam até " + remaining + " nesta página." : ""),
                    errors.join(" | "));
            });
        } catch (e) {
            show("Não foi possível verificar pendências.", e.message || "Falha de comunicação.");
        } finally {
            frame.src = "about:blank";
            running = false;
            update();
        }
    }
    toggle.addEventListener("click", () => {
        if (enabled) {
            setEnabled(false);
            show(running ? "Desativando após a operação atual..." : "Análise automática desligada.");
            return;
        }
        if (!window.confirm("Ativar o recálculo automático nesta lista? A ferramenta abre até cinco matérias pendentes por vez, salva somente notas reais ausentes e ignora matérias em edição. Faça backup antes. Não abra as mesmas matérias em outra aba.")) return;
        setEnabled(true);
        process();
    });
    runButton.addEventListener("click", process);
    refresh.addEventListener("click", () => location.reload());
    update();
    if (enabled) {
        show("Análise automática ativa. Aguarde a verificação...");
        setTimeout(process, 1000);
    }
    document.addEventListener("visibilitychange", () => {
        if (enabled && !running && document.visibilityState === "visible") process();
    });
})();
