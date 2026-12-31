(() => {
    "use strict";
    const cfg = window.M1NewsTVSeoMaterias, reader = window.M1NewsTVSeoReader;
    const el = name => document.getElementById("m1n-seo-" + name);
    if (!cfg || !reader || !el("frame")) return;
    const frame = el("frame"), start = el("start"), stop = el("stop"), all = el("all"),
        confirm = el("confirm"), status = el("status"), progress = el("progress"), log = el("log");
    const boxes = [...document.querySelectorAll(".m1n-seo-select")];
    const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
    let running = false, stopping = false;
    function updateButton() { start.disabled = running || !confirm.checked || !boxes.some(b => b.checked); }
    function line(row, text) {
        const li = document.createElement("li");
        li.textContent = (row?.title || "Matéria #" + row?.id) + " — " + text;
        log.appendChild(li);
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
    confirm.addEventListener("change", updateButton);
    boxes.forEach(box => box.addEventListener("change", () => { all.checked = boxes.length > 0 && boxes.every(b=>b.checked); updateButton(); }));
    all.addEventListener("change", () => { boxes.forEach(b => b.checked = all.checked); updateButton(); });
    stop.addEventListener("click", () => { stopping = true; stop.disabled = true; status.textContent = "Aguardando a finalização da matéria atual..."; });
    start.addEventListener("click", async () => {
        if (running || !confirm.checked) return;
        const ids = boxes.filter(b => b.checked).map(b => Number(b.value));
        if (!ids.length) return;
        running = true; stopping = false;
        updateButton(); stop.disabled = false; all.disabled = true; confirm.disabled = true;
        boxes.forEach(b=>b.disabled=true);
        log.replaceChildren(); progress.max = ids.length; progress.value = 0;
        el("preview").open = true;
        let ok = 0, pend = 0, processed = 0;
        for (const id of ids) {
            if (stopping) break;
            let row = {id};
            try {
                row = await rpc(id, "check");
                status.textContent = "Processando " + (processed+1) + "/" + ids.length + ": " + row.title;
                if (row.seo && row.readability && row.index_match === true) {
                    line(row, "Já avaliada e sincronizada; sem alterações.");
                    ok++;
                } else {
                    let values = {seo:0,readability:0};
                    if (!row.seo || !row.readability) values = await analyze(row, await open(row));
                    const result = await rpc(id, "save", {fingerprint:row.fingerprint, seo:String(values.seo), readability:String(values.readability)});
                    const verified = await rpc(id, "check");
                    const notes = "SEO: " + (verified.seo || "pendente") + " | Legibilidade: " + (verified.readability || "pendente");
                    if (verified.seo && verified.readability && verified.index_match === true) {
                        line(row, notes + " — Confirmadas no índice.");
                        ok++;
                    } else {
                        line(row, notes + " — " + (verified.index_match === true ? "Índice sincronizado; análise restante pendente." : "Notas existentes, mas índice não confirmado. Confira antes de repetir."));
                        pend++;
                    }
                }
            } catch (e) {
                line(row, e.name === "AbortError" ? "Tempo limite. Confira a matéria antes de repetir." : e.message || "Falha inesperada.");
                pend++;
            }
            processed++;
            progress.value = processed;
            frame.src = "about:blank";
            await delay(650);
        }
        running = false; stop.disabled = true; all.disabled = false; confirm.disabled = false;
        boxes.forEach(b=>b.disabled=false);
        updateButton();
        status.textContent = (stopping ? "Interrompido. " : "Concluído. ") + ok + " confirmada(s), " + pend + " pendente(s). Atualize a página para obter a fila atual.";
    });
    updateButton();
})();
