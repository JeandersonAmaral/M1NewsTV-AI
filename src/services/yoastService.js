const {
    Paper,
    SeoAssessor
} = require("yoastseo");

const PortugueseResearcher =
    require(
        "yoastseo/build/languageProcessing/languages/pt/Researcher"
    ).default;

const {
    setLocaleData
} = require("@wordpress/i18n");

const yoastPtBR =
    require("../translations/yoast-pt_BR.json");
const complementoPtBR = require("../translations/yoast-pt_BR-complemento.json");

// ==================================================
// CARREGAR TRADUÇÕES DO YOAST
// ==================================================

setLocaleData(
    { ...yoastPtBR.locale_data["wordpress-seo"], ...complementoPtBR },
    "wordpress-seo"
);

// ==================================================
// MONTAR CONTEÚDO PARA ANÁLISE
// ==================================================

function montarConteudoParaAnalise({
    conteudo = "",
    imagem = "",
    altText = ""
}) {

    let conteudoAnalise =
        String(conteudo || "");

    /*
     * A imagem de capa não faz parte necessariamente
     * do HTML do conteúdo original.
     *
     * Para que o Yoast possa analisar o ALT da imagem,
     * adicionamos uma representação temporária da imagem
     * SOMENTE no conteúdo utilizado pela análise.
     *
     * O conteúdo original nunca é alterado.
     */

    if (imagem) {

        const imagemHTML =
            `
<img
    src="${String(imagem)
        .replace(/"/g, "&quot;")}"
    alt="${String(altText || "")
        .replace(/"/g, "&quot;")}"
>
`;

        conteudoAnalise =
            `${imagemHTML}\n${conteudoAnalise}`;
    }

    return conteudoAnalise;
}

// ==================================================
// ANALISAR SEO
// ==================================================

function analisarMateriaSEO({
    titulo = "",
    conteudo = "",
    slug = "",
    metaDescription = "",
    focusKeyword = "",
    imagem = "",
    altText = ""
}) {

    try {

        const conteudoParaAnalise =
            montarConteudoParaAnalise({
                conteudo,
                imagem,
                altText
            });

        const paper =
            new Paper(
                conteudoParaAnalise,
                {
                    keyword:
                        focusKeyword,
                    title:
                        titulo,
                    slug:
                        slug,
                    description:
                        metaDescription,
                    locale:
                        "pt_BR"
                }
            );

        const researcher =
            new PortugueseResearcher(
                paper
            );

        const assessor =
            new SeoAssessor(
                researcher
            );

        assessor.assess(
            paper
        );

        const resultados =
            assessor.results.filter(
                resultado =>
                    resultado._identifier !==
                        "titleWidth" &&
                    resultado._identifier !==
                        "functionWordsInKeyphrase"
            );

        return {
            sucesso: true,
            analisadoPor:
                "YoastSEO.js",
            resultados
        };

    } catch (error) {

        console.error(
            "[YOAST SEO] Erro ao analisar matéria:",
            error
        );

        return {
            sucesso: false,
            mensagem:
                "Não foi possível realizar a análise SEO com o YoastSEO.js.",
            erro:
                error.message
        };

    }

}

module.exports = {
    analisarMateriaSEO
};