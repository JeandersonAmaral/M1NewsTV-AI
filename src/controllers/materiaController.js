const {
    gerarMateria: gerarMateriaIA,
    regenerarCampo: regenerarCampoIA
} = require("../services/aiService");

const { extrairMateria } =
    require("../services/articleExtractor");

const {
    enviarMateriaParaWordPress,
    obterAutoresPermitidos,
    obterCategoriasDisponiveis
} = require("../services/wordpressService");

const { validarUrl } =
    require("../utils/urlValidator");

const logger =
    require("../utils/logger");
const agendamento = require("../../public/js/modules/agendamento");

const {
    otimizarMateriaSEO
} = require("../services/seoOptimizationService");

// ========================================
// IDENTIFICAR FONTE
// ========================================

function identificarFonte(url) {

    try {

        const dominio =
            new URL(url)
                .hostname
                .replace("www.", "")
                .toLowerCase();

        const fontes = {

            "agenciabrasil.ebc.com.br":
                "Agência Brasil",

            "brasildefato.com.br":
                "Brasil de Fato"

        };

        if (fontes[dominio]) {

            return fontes[dominio];

        }

        return dominio;

    } catch (error) {

        return "Fonte não identificada";

    }

}

// ========================================
// MONTAR CONTEÚDO FINAL
// ========================================

function escaparHTML(valor) {
    return String(valor || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
}

function montarConteudoFinal(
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
        corpoOriginal,
        fonteHTML
    ].join("\n\n");

}

// ========================================
// LISTAR AUTORES
// ========================================

// ========================================
// LISTAR AUTORES
// ========================================

async function listarAutores(req, res) {

    try {

        const autores =
            await obterAutoresPermitidos();

        return res.json({

            sucesso: true,

            autores,
            autorPadrao: autores.find(a => a.id === require("../services/autorService").AUTOR_PADRAO)?.id || autores[0].id

        });

    } catch (error) {

        logger.error(
            "Erro ao buscar autores:",
            error
        );

        return res.status(500).json({

            sucesso: false,

            mensagem:
                error.message ||
                "Não foi possível buscar os autores."

        });

    }

}

// ========================================
// GERAR MATÉRIA
// ========================================

async function gerarMateria(req, res) {

    const { url } =
        req.body;

    // ========================================
    // VALIDAR URL
    // ========================================

    if (!url) {

        return res.status(400).json({

            sucesso: false,

            mensagem:
                "A URL da matéria é obrigatória."

        });

    }

    try {

        // ========================================
        // VALIDAR URL CONTRA SSRF
        // ========================================

        validarUrl(url);

        // ========================================
        // 1. EXTRAIR MATÉRIA ORIGINAL
        // ========================================

        logger.info(
            "Extraindo matéria da fonte..."
        );

        const materiaOriginal =
            await extrairMateria(url);

        // ========================================
        // 2. IDENTIFICAR FONTE
        // ========================================

        const fonte =
            identificarFonte(url);

        // ========================================
        // 3. GERAR INFORMAÇÕES EDITORIAIS
        // ========================================

        logger.info(
            "Gerando informações editoriais com IA..."
        );

        const categoriasDisponiveis = await obterCategoriasDisponiveis();
        const materiaGerada =
            await gerarMateriaIA(
                materiaOriginal.titulo,
                materiaOriginal.texto,
                categoriasDisponiveis.map(c => c.name)
            );

        // ========================================
        // 4. PREPARAR DADOS PARA SEO
        // ========================================

        /*
         * A imagem original é adicionada antes da
         * otimização SEO para que o serviço possa
         * utilizá-la durante a análise.
         *
         * O corpo original continua separado e
         * não é alterado pela IA.
         */

        materiaGerada.imagem =
            materiaOriginal.imagem || null;

        // ========================================
        // 5. OTIMIZAR SEO AUTOMATICAMENTE
        // ========================================

        logger.info(
            "Iniciando otimização SEO automática..."
        );

        const resultadoSEO =
            await otimizarMateriaSEO({

                materia:
                    materiaGerada,

                corpoOriginal:
                    materiaOriginal.html,
                textoOriginal: materiaOriginal.texto,

                fonte,
                url,
                tituloOriginal: materiaOriginal.titulo

            });

        // ========================================
        // 6. APLICAR RESULTADO DA OTIMIZAÇÃO
        // ========================================

        const materiaOtimizada =
            resultadoSEO.materia;

        Object.assign(
            materiaGerada,
            materiaOtimizada
        );

        // ========================================
        // 7. MONTAR CONTEÚDO FINAL
        // ========================================

        /*
         * IMPORTANTE:
         *
         * O corpo utilizado aqui continua sendo
         * exatamente o HTML original extraído.
         *
         * A otimização SEO não recebe autorização
         * para alterar esse conteúdo.
         */

        const conteudoFinal =
            montarConteudoFinal(

                materiaGerada.subtitulo,

                materiaOriginal.html,

                fonte,
                url

            );

        materiaGerada.conteudo =
            conteudoFinal;

        // ========================================
        // 8. MANTER IMAGEM ORIGINAL
        // ========================================

        materiaGerada.imagem =
            materiaOriginal.imagem || null;

        // ========================================
        // 9. ANÁLISE SEO FINAL
        // ========================================

        materiaGerada.analiseSEO =
            resultadoSEO.analiseSEO;

        // ========================================
        // 10. LOG FINAL
        // ========================================

        logger.info(
            `Matéria processada: ${materiaGerada.titulo}`
        );

        // ========================================
        // 11. RETORNAR PARA A INTERFACE
        // ========================================

        return res.json({

            sucesso: true,

            materiaOriginal,

            materiaGerada,
            categoriasDisponiveis

        });

    } catch (error) {

        logger.error(
            "Erro ao processar matéria:",
            error
        );

        return res.status(500).json({

            sucesso: false,

            mensagem:
                error.message ||
                "Erro ao processar a matéria."

        });

    }

}

// ========================================
// REGENERAR CAMPO INDIVIDUAL
// ========================================

async function regenerarCampo(req, res) {

    const {
        campo,
        materia
    } = req.body;

    // ========================================
    // VALIDAR CAMPO
    // ========================================

    if (!campo) {

        return res.status(400).json({

            sucesso: false,

            mensagem:
                "O campo para regeneração é obrigatório."

        });

    }

    // ========================================
    // VALIDAR MATÉRIA
    // ========================================

    if (
        !materia ||
        typeof materia !== "object"
    ) {

        return res.status(400).json({

            sucesso: false,

            mensagem:
                "Os dados da matéria são obrigatórios."

        });

    }

    try {

        logger.info(
            `Solicitada regeneração do campo: ${campo}`
        );

        // ========================================
        // REGENERAR CAMPO
        // ========================================

        const resultado =
            await regenerarCampoIA(

                campo,

                materia

            );

        // ========================================
        // RETORNAR RESULTADO
        // ========================================

        return res.json({

            sucesso: true,

            campo,

            resultado

        });

    } catch (error) {

        logger.error(
            `Erro ao regenerar campo ${campo}:`,
            error
        );

        return res.status(500).json({

            sucesso: false,

            mensagem:
                error.message ||
                "Não foi possível regenerar o campo."

        });

    }

}

// ========================================
// ENVIAR MATÉRIA PARA WORDPRESS
// ========================================

async function enviarMateria(req, res) {
    const errosLimites = require("../../public/js/modules/limites").violacoes(req.body);
    if (errosLimites.length) {
        return res.status(400).json({ sucesso: false, mensagem: errosLimites.map(e => e.mensagem).join("\n") });
    }
    if (req.body.revisado !== true) {
        return res.status(400).json({ sucesso: false, mensagem: "Confirme a revisão editorial e as permissões de uso antes de enviar." });
    }

    const {
        titulo,
        conteudo,
        descricao,
        slug,
        tags,
        categorias,
        categoriaPrimaria,
        frase_chave,
        meta_descricao,
        imagem,
        imagem_titulo,
        alt_text,
        imagem_legenda,
        imagem_descricao,
        autorId,
        destino,
        dataAgendamento
    } = req.body;

    if (destino === "future") {
        try {
            agendamento.validar(dataAgendamento);
        } catch (error) {
            return res.status(400).json({ sucesso: false, mensagem: error.message });
        }
    }

    // ========================================
    // VALIDAR CAMPOS
    // ========================================

    if (!titulo) {

        return res.status(400).json({
            sucesso: false,
            mensagem:
                "O título da matéria é obrigatório."
        });

    }

    if (!conteudo) {

        return res.status(400).json({
            sucesso: false,
            mensagem:
                "O conteúdo da matéria está vazio."
        });

    }

    if (!Array.isArray(categorias) || !categorias.length ||
        !categorias.every(id => Number.isSafeInteger(id) && id > 0) ||
        !categorias.includes(categoriaPrimaria)) {
        return res.status(400).json({ sucesso: false, mensagem: "Escolha uma categoria primária entre as categorias selecionadas." });
    }

    // ========================================
    // ENVIAR MATÉRIA
    // ========================================

    try {

        logger.info(
            `Enviando matéria para o WordPress: ${titulo}`
        );

        const resultado =
            await enviarMateriaParaWordPress({

                titulo,
                conteudo,
                descricao,
                slug,
                tags,
                categorias,
                categoriaPrimaria,
                frase_chave,
                meta_descricao,
                imagem,
                imagem_titulo,
                alt_text,
                imagem_legenda,
                imagem_descricao,
                autorId,
                destino,
                dataAgendamento

            });

        // ========================================
        // RETORNAR PARA O FRONTEND
        // ========================================

        return res.json({

            sucesso: true,

            id:
                resultado.id,

            link:
                resultado.link,

            status:
                resultado.status

        });

    } catch (error) {

        logger.error(
            "Erro ao enviar matéria:",
            error
        );

        return res.status(500).json({

            sucesso: false,

            mensagem:
                error.message ||
                "Não foi possível enviar a matéria para o WordPress."

        });

    }

}

// ========================================
// TESTE WORDPRESS
// ========================================

async function testarWordPress(req, res) {

    try {

        logger.info(
            "Executando teste de integração com WordPress..."
        );

        const [autores, categorias] = await Promise.all([obterAutoresPermitidos(), obterCategoriasDisponiveis()]);
        return res.json({ sucesso: true, autores: autores.length, categorias: categorias.length,
            mensagem: "Conexão com WordPress verificada (nenhum post criado)." });
    } catch (error) {

        logger.error(
            "Erro no teste do WordPress:",
            error
        );

        return res.status(500).json({

            sucesso: false,

            mensagem:
                error.message

        });

    }

}

// ========================================
// EXPORTAR
// ========================================

module.exports = {

    gerarMateria,

    regenerarCampo,

    enviarMateria,

    testarWordPress,

    listarAutores

};