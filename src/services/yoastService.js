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

setLocaleData(
    yoastPtBR.locale_data["wordpress-seo"],
    "wordpress-seo"
);

function analisarMateriaSEO({
    titulo = "",
    conteudo = "",
    slug = "",
    metaDescription = "",
    focusKeyword = ""
}) {
    try {
        const paper =
            new Paper(
                conteudo,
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
            assessor.results
                .filter(
                    resultado =>
                        resultado._identifier !==
                        "titleWidth"
                );

        return {
            sucesso:
                true,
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
            sucesso:
                false,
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
