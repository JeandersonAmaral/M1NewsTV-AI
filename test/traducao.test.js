const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const i18n = require("@wordpress/i18n");
const yoastOriginal = require("../src/translations/yoast-pt_BR.json").locale_data["wordpress-seo"];
const complemento = require("../src/translations/yoast-pt_BR-complemento.json");
const { Paper, SeoAssessor } = require("yoastseo");
const PortugueseResearcher = require("yoastseo/build/languageProcessing/languages/pt/Researcher").default;
const exemplo = {
    titulo: "Maricá recebe atividades", conteudo: "<p>Maricá recebe atividades. " + "Uma notícia sobre a cidade. ".repeat(90) + "</p>",
    slug: "marica-atividades", metaDescription: "Maricá recebe atividades e moradores nesta semana.", focusKeyword: "Maricá"
};
i18n.setLocaleData(yoastOriginal, "wordpress-seo");
const paper = new Paper(exemplo.conteudo, { keyword: exemplo.focusKeyword, title: exemplo.titulo, slug: exemplo.slug, description: exemplo.metaDescription, locale: "pt_BR" });
const original = new SeoAssessor(new PortugueseResearcher(paper));
original.assess(paper);
const notasOriginais = original.results.filter(r => !["titleWidth", "functionWordsInKeyphrase"].includes(r._identifier)).map(r => [r._identifier, r.score]);
const { analisarMateriaSEO } = require("../src/services/yoastService");

test("catálogo pt-BR cobre as mensagens das avaliações SEO ativas e preserva os marcadores", () => {
    const arquivos = ["IntroductionKeywordAssessment", "KeyphraseLengthAssessment", "KeywordDensityAssessment", "MetaDescriptionKeywordAssessment", "MetaDescriptionLengthAssessment", "SubHeadingsKeywordAssessment", "TextCompetingLinksAssessment", "KeyphraseInImageTextAssessment", "ImageCountAssessment", "TextLengthAssessment", "OutboundLinksAssessment", "KeyphraseInSEOTitleAssessment", "InternalLinksAssessment", "UrlKeywordAssessment", "SingleH1Assessment"];
    const dir = path.dirname(require.resolve("yoastseo/build/scoring/assessments/seo/KeywordDensityAssessment"));
    for (const nome of arquivos) {
        const codigo = fs.readFileSync(path.join(dir, nome + ".js"), "utf8");
        const chamadas = codigo.matchAll(/\(0, _i18n\.(__|_n)\)\(\s*("(?:[^"\\]|\\.)*")\s*,\s*("(?:[^"\\]|\\.)*")/g);
        for (const [, metodo, a, b] of chamadas) {
            const singular = JSON.parse(a), plural = JSON.parse(b);
            const valores = complemento[singular] || yoastOriginal[singular];
            assert.ok(valores?.[0], `Sem tradução: ${singular}`);
            if (metodo === "_n") assert.ok(valores[1], `Sem plural: ${singular}`);
            if (complemento[singular]) {
                const originais = metodo === "_n" ? [singular, plural] : [singular];
                originais.forEach((texto, i) => {
                    const marcadores = s => (s.match(/%\d+\$[sd]/g) || []).sort();
                    assert.deepEqual(marcadores(valores[i]), marcadores(texto));
                });
            }
        }
    }
});

test("Yoast real apresenta mensagens em português sem alterar identificadores ou pontuações", () => {
    const resultado = analisarMateriaSEO(exemplo);
    assert.equal(resultado.sucesso, true);
    assert.deepEqual(resultado.resultados.map(r => [r._identifier, r.score]), notasOriginais);
    const densidade = resultado.resultados.find(r => r._identifier === "keyphraseDensity");
    assert.match(densidade.text, /Densidade da frase-chave/);
    assert.match(densidade.text, /encontrada 1 vez/);
    assert.doesNotMatch(densidade.text, /Keyphrase density|The keyphrase was found/);
    const vazio = analisarMateriaSEO({});
    assert.equal(vazio.sucesso, true);
    assert.match(vazio.resultados.find(r => r._identifier === "metaDescriptionLength").text, /Nenhuma meta descrição foi definida/);
    assert.match(vazio.resultados.find(r => r._identifier === "keyphraseInSEOTitle").text, /Adicione uma frase-chave/);
    const singular = "%1$sKeyphrase density%2$s: The keyphrase was found %3$d time.";
    const plural = "%1$sKeyphrase density%2$s: The keyphrase was found %3$d times.";
    assert.match(i18n.sprintf(i18n._n(singular, plural, 2, "wordpress-seo"), "", "", 2), /2 vezes/);
});

test("painel, acesso e cadastro têm rótulos em português e preservam IDs", () => {
    for (const nome of ["index", "login", "register"]) {
        const dom = new JSDOM(fs.readFileSync(`public/${nome}.html`, "utf8"));
        try {
            const doc = dom.window.document;
            assert.equal(doc.documentElement.lang, "pt-BR");
            if (nome === "index") {
                assert.equal(doc.getElementById("sair").textContent.trim(), "Sair");
                assert.match(doc.querySelector('label[for="slug"]').textContent, /Endereço amigável \(slug\)/);
                assert.ok(doc.querySelector('img[alt="Prévia da imagem da matéria"]'));
                assert.match(doc.body.textContent, /página inicial/);
            } else if (nome === "login") assert.match(doc.title, /Acesso/);
            else assert.match(doc.body.textContent, /Voltar para a tela de acesso/);
        } finally { dom.window.close(); }
    }
});
