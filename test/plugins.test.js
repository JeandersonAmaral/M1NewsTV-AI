const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {JSDOM}=require("jsdom");
const reader=require("../wordpress/m1newstv-recalcular-seo-materias/leitor.js");
test("plugin M1 lê notas reais do editor e só retorna notas ausentes",()=>{
    const dom=new JSDOM('<input id="post_ID" value="9"><input name="yoast_wpseo_focuskw" value="Maricá"><input name="yoast_wpseo_linkdex" value="81"><input name="yoast_wpseo_content_score" value="57">');
    try {
        const w=dom.window;
        assert.equal(reader.capture(w,w.document,9,"Maricá"),null);
        w.__m1NewsTVSeoReadOnly=true;
        assert.equal(reader.capture(w,w.document,8,"Maricá"),null);
        assert.equal(reader.capture(w,w.document,9,"Outro termo"),null);
        const real=reader.capture(w,w.document,9,"Maricá");
        assert.deepEqual(real,{seo:81,readability:57});
        assert.deepEqual(reader.missing({seo:44,readability:0},real),{seo:0,readability:57});
        assert.equal(reader.validScore("101"),0);
        assert.equal(reader.validScore("verde"),0);
        assert.equal(reader.validScore("0"),0);
    } finally {dom.window.close();}
});
test("plugins têm rotas e namespace próprios, não usam atualização de conteúdo",()=>{
    const primary=fs.readFileSync("wordpress/m1newstv-ai-yoast/m1newstv-ai-yoast.php","utf8");
    const recalc=fs.readFileSync("wordpress/m1newstv-recalcular-seo-materias/m1newstv-recalcular-seo-materias.php","utf8");
    assert.match(primary,/register_rest_route\('m1newstv-ai\/v1'/);
    for(const key of ["_yoast_wpseo_primary_category","_yoast_wpseo_focuskw","_yoast_wpseo_metadesc"]) assert.ok(primary.includes(key));
    assert.match(primary,/current_user_can\('edit_post'/);
    assert.match(recalc,/check_ajax_referer/);
    assert.match(recalc,/M1NewsTV_SEO_Materias/);
    assert.doesNotMatch(recalc.replace(/^\s*\/\/.*$/gm,""),/\bwp_update_post\s*\(/);
    assert.doesNotMatch(primary+recalc,/register_rest_route\('marica-on-ai/);
});
