const {
    analisarMateriaSEO
} = require("./yoastService");

const {
    otimizarCamposSEO
} = require("./aiService");

const limites = require("../../public/js/modules/limites");

const logger =
    require("../utils/logger");

// ==================================================
// CONFIGURAÇÃO
// ==================================================

// Só recomendamos mudanças que podem ser feitas nos campos editoriais.
// Links, tamanho do texto e outras regras que exigem mudar o corpo não
// justificam uma nova chamada à IA. O Yoast continua exibindo todas elas.
const AVALIACOES_AJUSTAVEIS = new Set([
    "introductionKeyword", "keyphraseLength", "keyphraseDensity",
    "subheadingsKeyword", "keyphraseInSEOTitle", "slugKeyword",
    "metaDescriptionKeyword", "metaDescriptionLength", "imageKeyphrase"
]);
const MAX_CONTEXTO_SEO = 5000;

// ==================================================
// CAMPOS QUE PODEM SER ALTERADOS
// ==================================================

const CAMPOS_PERMITIDOS = [
    "titulo",
    "subtitulo",
    "frase_chave",
    "slug",
    "meta_descricao",
    "alt_text"
];

// ==================================================
// MONTAR CONTEÚDO PARA ANÁLISE
// ==================================================

function escaparHTML(valor) {
    return String(valor || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

function montarConteudoAnalise(
    subtitulo,
    corpoOriginal,
    fonte,
    url
) {

    const subtituloHTML =
        `<h1 style="text-align: center;"><strong>${escaparHTML(subtitulo)}</strong></h1>`;

    const fonteHTML =
        `<p><strong>Fonte:</strong> <a href="${escaparHTML(url)}" rel="noopener noreferrer">${escaparHTML(fonte)}</a></p>`;

    return [
        subtituloHTML,
        corpoOriginal || "",
        fonteHTML
    ].join("\n\n");

}

// ==================================================
// PREPARAR CAMPOS PARA A IA
// ==================================================

function prepararMateriaParaIA(materia) {

    const materiaSEO = {};

    for (
        const campo
        of CAMPOS_PERMITIDOS
    ) {

        materiaSEO[campo] =
            typeof materia[campo] === "string"
                ? materia[campo]
                : "";

    }

    return materiaSEO;

}

// ==================================================
// RESUMIR RESULTADOS DO YOAST
// ==================================================

function resumirResultadosSEO(resultados, materia) {
    if (!Array.isArray(resultados)) return [];
    return resultados.filter(resultado =>
        AVALIACOES_AJUSTAVEIS.has(resultado._identifier) &&
        (resultado._identifier !== "imageKeyphrase" || Boolean(materia.imagem)) &&
        Number.isFinite(resultado.score) && resultado.score < 8
    ).map(resultado => ({
        identificador: resultado._identifier,
        pontuacao: resultado.score,
        mensagem: typeof resultado.text === "string"
            ? resultado.text.replace(/<[^>]*>/g, "").slice(0, 300) : ""
    }));
}

function deficitSEO(resultados) {
    return resultados.reduce((total, resultado) => total + 8 - resultado.pontuacao, 0);
}

// ==================================================
// GARANTIR CAMPOS SEGUROS
// ==================================================

function normalizarTitulo(texto) {
    return String(texto || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^\w\s]/g,"").replace(/\s+/g," ").trim();
}

function preservarCamposPermitidos(
    materiaAtual,
    resultadoIA,
    tituloOriginal
) {

    const materiaAtualizada = {
        ...materiaAtual
    };

    if (
        !resultadoIA ||
        typeof resultadoIA !== "object"
    ) {

        return materiaAtualizada;

    }

    for (
        const campo
        of CAMPOS_PERMITIDOS
    ) {

        if (
            typeof resultadoIA[campo] === "string" &&
            resultadoIA[campo].trim() &&
            !limites.violacoes({[campo]:resultadoIA[campo].trim()}).length &&
            !(campo === "titulo" && normalizarTitulo(resultadoIA[campo]) === normalizarTitulo(tituloOriginal))
        ) {

            materiaAtualizada[campo] =
                resultadoIA[campo].trim();

        }

    }

    return materiaAtualizada;

}

// ==================================================
// EXECUTAR ANÁLISE YOAST
// ==================================================

function executarAnaliseSEO(
    materia,
    conteudo
) {

    return analisarMateriaSEO({

        titulo:
            materia.titulo,

        conteudo,

        slug:
            materia.slug,

        metaDescription:
            materia.meta_descricao,

        focusKeyword:
            materia.frase_chave,

        imagem:
            materia.imagem || "",

        altText:
            materia.alt_text || ""

    });

}

// ==================================================
// OTIMIZAR MATÉRIA
// ==================================================

async function otimizarMateriaSEO({
    materia,
    corpoOriginal,
    textoOriginal,
    fonte,
    url,
    tituloOriginal
}) {
    const materiaAtual = { ...materia };
    const analisar = m => executarAnaliseSEO(m,
        montarConteudoAnalise(m.subtitulo, corpoOriginal, fonte, url));

    logger.info("Iniciando análise SEO local...");
    const analiseSEO = analisar(materiaAtual);
    const resultadoInicial = { materia: materiaAtual, analiseSEO };
    if (!analiseSEO.sucesso) {
        logger.warn("Não foi possível realizar a análise SEO. Mantendo matéria atual.");
        return resultadoInicial;
    }

    const problemas = resumirResultadosSEO(analiseSEO.resultados, materiaAtual);
    const errosAntes = limites.violacoes(materiaAtual).filter(e => CAMPOS_PERMITIDOS.includes(e.campo));
    if (!problemas.length && !errosAntes.length) {
        logger.info("SEO: nenhuma correção automática necessária nos campos editoriais.");
        return resultadoInicial;
    }

    const materiaParaIA = {
        ...prepararMateriaParaIA(materiaAtual),
        conteudo: String(textoOriginal || String(corpoOriginal || "").replace(/<[^>]*>/g, " "))
            .replace(/\s+/g, " ").trim().slice(0, MAX_CONTEXTO_SEO)
    };
    let resultadoIA;
    try {
        logger.info("SEO: uma única tentativa de otimização complementar (até 15 segundos, sem novas tentativas).");
        resultadoIA = await otimizarCamposSEO(materiaParaIA, problemas);
    } catch (erro) {
        logger.warn("Otimização SEO interrompida; matéria inicial preservada: " + erro.message);
        return resultadoInicial;
    }

    const materiaOtimizada = preservarCamposPermitidos(materiaAtual, resultadoIA, tituloOriginal);
    if (!CAMPOS_PERMITIDOS.some(campo => materiaAtual[campo] !== materiaOtimizada[campo])) {
        logger.info("SEO: nenhuma alteração válida sugerida.");
        return resultadoInicial;
    }

    // Confirma o resultado com o Yoast real, sem outra chamada ao modelo.
    const analiseFinal = analisar(materiaOtimizada);
    const errosDepois = limites.violacoes(materiaOtimizada).filter(e => CAMPOS_PERMITIDOS.includes(e.campo));
    if (!analiseFinal.sucesso || (errosDepois.length >= errosAntes.length &&
        deficitSEO(resumirResultadosSEO(analiseFinal.resultados, materiaOtimizada)) > deficitSEO(problemas))) {
        logger.info("SEO: proposta não melhorou a análise ou não pôde ser confirmada. Mantendo a análise inicial.");
        return resultadoInicial;
    }

    for (const campo of CAMPOS_PERMITIDOS) {
        if (materiaAtual[campo] !== materiaOtimizada[campo]) logger.info(`SEO: campo "${campo}" otimizado.`);
    }
    logger.info("Otimização SEO automática concluída.");
    return { materia: materiaOtimizada, analiseSEO: analiseFinal };
}

// ==================================================
// EXPORTAR
// ==================================================

module.exports = {
    otimizarMateriaSEO
};