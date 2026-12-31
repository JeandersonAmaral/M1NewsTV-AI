(() => {
    "use strict";
    const block = Boolean(Number(window.M1NewsTVSeoEditor?.block));
    let tries = 0;
    const guard = () => {
        try {
            if (block) {
                const dispatch = window.wp?.data?.dispatch("core/editor");
                if (!dispatch || typeof dispatch.lockPostSaving !== "function" ||
                    typeof dispatch.lockPostAutosaving !== "function") return;
                dispatch.lockPostSaving("m1newstv-seo-lote");
                dispatch.lockPostAutosaving("m1newstv-seo-lote");
                window.__m1NewsTVSeoReadOnly = true;
            } else if (document.querySelector("form#post")) {
                window.wp?.autosave?.server?.suspend?.();
                // Nenhum botão de salvar é acionado pela ferramenta.
                window.__m1NewsTVSeoReadOnly = true;
            }
        } catch (_) {}
    };
    guard();
    const timer = setInterval(() => {
        if (!window.__m1NewsTVSeoReadOnly) guard();
        if (window.__m1NewsTVSeoReadOnly || ++tries > 80) clearInterval(timer);
    }, 250);
})();
