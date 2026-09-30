const {
    analisarMateriaSEO
} = require("./yoastService");

const {
    otimizarCamposSEO
} = require("./aiService");

const logger =
    require("../utils/logger");

// ==================================================
// CONFIGURAÇÃO
// ==================================================

const MAX_CICLOS =
    3;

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

function montarConteudoAnalise(
    subtitulo,
    corpoOriginal,
    fonte
) {

    const subtituloHTML =
        `<h1 style="text-align: center;"><strong>${subtitulo || ""}</strong></h1>`;

    const fonteHTML =
        `<p><strong>Fonte: ${fonte || ""}</strong></p>`;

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

function resumirResultadosSEO(resultados) {

    if (!Array.isArray(resultados)) {
        return [];
    }

    return resultados.map(resultado => ({

        identificador:
            resultado._identifier || "",

        pontuacao:
            resultado.score ?? null,

        mensagem:
            typeof resultado.text === "string"
                ? resultado.text.slice(0, 500)
                : ""

    }));

}

// ==================================================
// GARANTIR CAMPOS SEGUROS
// ==================================================

function preservarCamposPermitidos(
    materiaAtual,
    resultadoIA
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
            resultadoIA[campo].trim()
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
    fonte
}) {

    let materiaAtual = {
        ...materia
    };

    let analiseFinal = null;

    for (
        let ciclo = 1;
        ciclo <= MAX_CICLOS;
        ciclo++
    ) {

        logger.info(
            `Iniciando análise SEO - ciclo ${ciclo}/${MAX_CICLOS}...`
        );

        // ==========================================
        // CONTEÚDO PARA ANÁLISE LOCAL DO YOAST
        // ==========================================

        const conteudo =
            montarConteudoAnalise(
                materiaAtual.subtitulo,
                corpoOriginal,
                fonte
            );

        // ==========================================
        // ANALISAR SEO
        // ==========================================

        const analiseSEO =
            executarAnaliseSEO(
                materiaAtual,
                conteudo
            );

        if (!analiseSEO.sucesso) {

            logger.warn(
                "Não foi possível realizar a análise SEO. Mantendo matéria atual."
            );

            return {
                materia: materiaAtual,
                analiseSEO
            };

        }

        analiseFinal =
            analiseSEO;

        logger.info(
            `Análise SEO concluída no ciclo ${ciclo}.`
        );

        // ==========================================
        // PREPARAR RESULTADOS PARA A IA
        // ==========================================

        const resultadosResumidos =
            resumirResultadosSEO(
                analiseSEO.resultados
            );

        // ==========================================
        // ENVIAR SOMENTE CAMPOS SEO PARA A IA
        // ==========================================

        const materiaParaIA =
            prepararMateriaParaIA(
                materiaAtual
            );

        const resultadoIA =
            await otimizarCamposSEO(
                materiaParaIA,
                resultadosResumidos
            );

        // ==========================================
        // APLICAR SOMENTE CAMPOS PERMITIDOS
        // ==========================================

        const materiaOtimizada =
            preservarCamposPermitidos(
                materiaAtual,
                resultadoIA
            );

        // ==========================================
        // VERIFICAR ALTERAÇÕES
        // ==========================================

        let houveAlteracao =
            false;

        for (
            const campo
            of CAMPOS_PERMITIDOS
        ) {

            if (
                materiaOtimizada[campo] !==
                materiaAtual[campo]
            ) {

                houveAlteracao = true;

                logger.info(
                    `SEO: campo "${campo}" otimizado.`
                );

            }

        }

        materiaAtual =
            materiaOtimizada;

        // ==========================================
        // NADA MAIS PARA OTIMIZAR
        // ==========================================

        if (!houveAlteracao) {

            logger.info(
                "SEO: IA não identificou novas alterações necessárias."
            );

            break;

        }

    }

    // ==================================================
    // ANÁLISE FINAL
    // ==================================================

    const conteudoFinalAnalise =
        montarConteudoAnalise(
            materiaAtual.subtitulo,
            corpoOriginal,
            fonte
        );

    analiseFinal =
        executarAnaliseSEO(
            materiaAtual,
            conteudoFinalAnalise
        );

    logger.info(
        "Otimização SEO automática concluída."
    );

    return {

        materia:
            materiaAtual,

        analiseSEO:
            analiseFinal

    };

}

// ==================================================
// EXPORTAR
// ==================================================

module.exports = {
    otimizarMateriaSEO
};