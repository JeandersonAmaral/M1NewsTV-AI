(function (root, factory) {
    const api = factory();
    if (typeof module === "object" && module.exports) module.exports = api;
    else root.M1NewsTVSeoReader = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";
    function validScore(value) {
        if (value == null || !/^\d+$/.test(String(value).trim())) return 0;
        const n = Number(value);
        return Number.isInteger(n) && n > 0 && n <= 100 ? n : 0;
    }
    function field(doc, name) {
        const node = doc.querySelector('input[name="yoast_wpseo_' + name + '"], input[name="wpseo_' + name + '"], #hidden_wpseo_' + name + ', #yoast_wpseo_' + name);
        return node && typeof node.value === "string" ? node.value : undefined;
    }
    function capture(win, doc, id, keyword) {
        if (!win.__m1NewsTVSeoReadOnly) return null;
        let editor, meta;
        try {
            editor = win.wp?.data?.select("core/editor");
            meta = editor?.getEditedPostAttribute?.("meta") || {};
        } catch (_) { meta = {}; }
        const editorId = Number(editor?.getCurrentPostId?.() || doc.querySelector("#post_ID")?.value || 0);
        if (editorId !== id) return null;
        const focus = [field(doc, "focuskw"), meta._yoast_wpseo_focuskw]
            .filter(v => typeof v === "string").map(v => v.trim());
        if (!focus.length || !focus.includes(keyword.trim())) return null;
        // Only use values in Yoast's own fields / editor meta; never infer a score.
        const get = name => validScore(field(doc, name)) || validScore(meta["_yoast_wpseo_" + name]);
        return {seo: get("linkdex"), readability: get("content_score")};
    }
    function missing(before, real) {
        return {
            seo: before.seo === 0 ? validScore(real?.seo) : 0,
            readability: before.readability === 0 ? validScore(real?.readability) : 0
        };
    }
    return { validScore, capture, missing };
});
