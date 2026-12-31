const WORDPRESS_URL = (process.env.WORDPRESS_URL || "https://m1newstv.com").replace(/\/+$/, "");
// Impede o uso acidental do portal Maricá ON pelo assistente da M1.
if (/(^|\.)maricaon\.com(?:\.br)?$/i.test(new URL(WORDPRESS_URL).hostname)) {
    throw new Error("Configure o WordPress da M1NewsTV, não o Maricá ON.");
}
const WORDPRESS_USER = process.env.WORDPRESS_USER;
const WORDPRESS_APP_PASSWORD = process.env.WORDPRESS_APP_PASSWORD;

const sharp = require("sharp");
const logger = require("../utils/logger");
const agendamento = require("../../public/js/modules/agendamento");

const {
    AUTORES_PERMITIDOS,
    AUTOR_PADRAO
} = require("./autorService");

// ========================================
// AUTENTICAÇÃO
// ========================================

function getAuthHeader() {
    const credentials =
        `${WORDPRESS_USER}:${WORDPRESS_APP_PASSWORD}`;

    return (
        "Basic " +
        Buffer
            .from(credentials)
            .toString("base64")
    );
}

// ========================================
// HEADERS JSON
// ========================================

function getJsonHeaders() {
    return {
        "Content-Type": "application/json",
        "Authorization": getAuthHeader()
    };
}

// ========================================
// BUSCAR AUTORES PERMITIDOS
// ========================================

async function obterAutoresPermitidos() {

    const headers =
        getJsonHeaders();

    const idsPermitidos =
        AUTORES_PERMITIDOS.join(",");

    const response = await fetch(
        `${WORDPRESS_URL}/wp-json/wp/v2/users?include=${idsPermitidos}&per_page=100`,
        {
            method: "GET",
            headers
        }
    );

    if (!response.ok) {

        const erro =
            await response.text();

        logger.error(
            "Erro ao buscar autores no WordPress:",
            erro
        );

        throw new Error(
            "Não foi possível buscar os autores no WordPress."
        );
    }

    const usuarios =
        await response.json();

    if (!Array.isArray(usuarios)) throw new Error("Resposta inválida ao listar autores.");

    const autores =
        AUTORES_PERMITIDOS
            .map(id =>
                usuarios.find(
                    usuario =>
                        usuario.id === id
                )
            )
            .filter(Boolean)
            .map(usuario => ({
                id: usuario.id,
                name: usuario.name
            }));

    if (!autores.length) throw new Error("Nenhum autor autorizado no WordPress.");
    return autores;
}

async function validarAutor(autorId) {
    const autores = await obterAutoresPermitidos();
    const padrao = autores.find(a => a.id === AUTOR_PADRAO)?.id || autores[0].id;
    const id = Number(autorId ?? padrao);
    if (!Number.isSafeInteger(id) || !autores.some(a => a.id === id)) {
        throw new Error("O autor selecionado não está autorizado no WordPress da M1NewsTV.");
    }
    return id;
}

async function obterCategoriasDisponiveis() {
    const categorias = [];
    let pagina = 1;
    let totalPaginas = 1;
    do {
        const response = await fetch(WORDPRESS_URL + "/wp-json/wp/v2/categories?per_page=100&hide_empty=false&orderby=name&order=asc&page=" + pagina,
            { headers: getJsonHeaders() });
        if (!response.ok) throw new Error("Não foi possível carregar as categorias do WordPress.");
        const data = await response.json();
        if (!Array.isArray(data)) throw new Error("Resposta inválida ao carregar categorias.");
        categorias.push(...data.map(c => ({ id: c.id, name: c.name, parent: c.parent })));
        totalPaginas = Number(response.headers.get("x-wp-totalpages")) || 1;
        pagina++;
    } while (pagina <= totalPaginas);
    return categorias;
}

// ========================================
// BUSCAR OU CRIAR TAG
// ========================================

async function obterOuCriarTag(nome) {

    const headers =
        getJsonHeaders();

    const nomeLimpo =
        nome.trim();

    if (!nomeLimpo) {
        return null;
    }

    // ========================================
    // BUSCAR PELO NOME
    // ========================================

    const busca = await fetch(
        `${WORDPRESS_URL}/wp-json/wp/v2/tags?search=${encodeURIComponent(nomeLimpo)}&per_page=100`,
        {
            method: "GET",
            headers
        }
    );

    if (!busca.ok) {
        throw new Error(
            "Não foi possível buscar a tag: " +
            nomeLimpo
        );
    }

    const tags =
        await busca.json();

    const tagExistente =
        tags.find(
            tag =>
                tag.name.toLowerCase() ===
                nomeLimpo.toLowerCase()
        );

    if (tagExistente) {
        return tagExistente.id;
    }

    // ========================================
    // GERAR SLUG
    // ========================================

    const slug =
        nomeLimpo
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9\s-]/g, "")
            .trim()
            .replace(/\s+/g, "-");

    // ========================================
    // BUSCAR PELO SLUG
    // ========================================

    const buscaSlug = await fetch(
        `${WORDPRESS_URL}/wp-json/wp/v2/tags?slug=${encodeURIComponent(slug)}`,
        {
            method: "GET",
            headers
        }
    );

    if (buscaSlug.ok) {

        const tagsSlug =
            await buscaSlug.json();

        if (tagsSlug.length > 0) {
            return tagsSlug[0].id;
        }
    }

    // ========================================
    // CRIAR TAG
    // ========================================

    const novaTag = await fetch(
        `${WORDPRESS_URL}/wp-json/wp/v2/tags`,
        {
            method: "POST",
            headers,
            body: JSON.stringify({
                name: nomeLimpo,
                slug
            })
        }
    );

    const data =
        await novaTag.json();

    // ========================================
    // TAG JÁ EXISTENTE
    // ========================================

    if (!novaTag.ok) {

        if (
            data.code === "term_exists" &&
            data.data &&
            data.data.term_id
        ) {
            return data.data.term_id;
        }

        throw new Error(
            data.message ||
            `Não foi possível criar a tag: ${nomeLimpo}`
        );
    }

    return data.id;
}

// ========================================
// BAIXAR E PROCESSAR IMAGEM
// ========================================

async function baixarImagem(url) {

    if (!url) {
        return null;
    }

    try {

        const response =
            await fetch(url);

        if (!response.ok) {

            logger.warn(
                `Não foi possível baixar a imagem. Status: ${response.status}`
            );

            return null;
        }

        const arrayBuffer =
            await response.arrayBuffer();

        const buffer =
            Buffer.from(arrayBuffer);

        const metadataOriginal =
            await sharp(buffer).metadata();

        if (
            !metadataOriginal.width ||
            !metadataOriginal.height
        ) {
            throw new Error(
                "Não foi possível identificar as dimensões da imagem."
            );
        }

        const imagemOrientada =
            sharp(buffer).rotate();

        const metadataOrientada =
            await imagemOrientada.metadata();

        if (
            !metadataOrientada.width ||
            !metadataOrientada.height
        ) {
            throw new Error(
                "Não foi possível identificar as dimensões da imagem orientada."
            );
        }

        const imagemProcessada =
            await imagemOrientada
                .resize({
                    width: 1080,
                    withoutEnlargement: false,
                    fit: "inside"
                })
                .webp({
                    quality: 90
                })
                .toBuffer();

        const metadataFinal =
            await sharp(imagemProcessada).metadata();

        logger.info(
            `Imagem processada: ${metadataOriginal.width}x${metadataOriginal.height} → ${metadataFinal.width}x${metadataFinal.height}`
        );

        return {
            buffer: imagemProcessada,
            contentType: "image/webp",
            extensao: "webp",
            processada: true,
            largura: metadataFinal.width,
            altura: metadataFinal.height
        };

    } catch (error) {

        logger.error(
            "Erro ao baixar/processar imagem:",
            error.message
        );

        return null;
    }
}

// ========================================
// ENVIAR IMAGEM PARA WORDPRESS
// ========================================

async function enviarImagemParaWordPress(
    imagemUrl,
    titulo,
    tags,
    altTexto,
    tituloImagem,
    legendaImagem,
    descricaoImagem
) {

    if (!imagemUrl) {
        return null;
    }

    const imagem =
        await baixarImagem(imagemUrl);

    if (!imagem) {

        logger.error(
            "Não foi possível baixar/processar a imagem."
        );

        return null;
    }

    // ========================================
    // GERAR TEXTO DAS TAGS
    // ========================================

    const tagsTexto =
        Array.isArray(tags)
            ? tags
                .filter(
                    tag =>
                        tag &&
                        typeof tag === "string" &&
                        tag.trim()
                )
                .map(
                    tag =>
                        tag.trim()
                )
                .join(", ")
            : "";

    // ========================================
    // GERAR NOME DO ARQUIVO
    // ========================================

    const nomeArquivo =
        (titulo || "imagem-materia")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9\s-]/g, "")
            .trim()
            .replace(/\s+/g, "-")
            .substring(0, 80);

    const filename =
        `${nomeArquivo || "imagem-materia"}.${imagem.extensao}`;

    // ========================================
    // ENVIAR ARQUIVO
    // ========================================

    const response = await fetch(
        `${WORDPRESS_URL}/wp-json/wp/v2/media`,
        {
            method: "POST",
            headers: {
                "Authorization":
                    getAuthHeader(),

                "Content-Type":
                    imagem.contentType,

                "Content-Disposition":
                    `attachment; filename="${filename}"`
            },
            body: imagem.buffer
        }
    );

    // ========================================
    // LER RESPOSTA
    // ========================================

    const responseText =
        await response.text();

    let data;

    try {

        data =
            JSON.parse(responseText);

    } catch (error) {

        logger.error(
            `WordPress retornou resposta inválida ao enviar a imagem. Status: ${response.status}`
        );

        throw new Error(
            `WordPress retornou uma resposta inválida ao enviar a imagem. Status: ${response.status}`
        );
    }

    // ========================================
    // ERRO NO UPLOAD
    // ========================================

    if (!response.ok) {

        logger.error(
            `WordPress recusou o upload da imagem. HTTP ${response.status}`
        );

        logger.error(
            "Resposta do WordPress:",
            data
        );

        throw new Error(
            data.message ||
            `WordPress recusou o upload da imagem. HTTP ${response.status}`
        );
    }

    logger.info(
        `Imagem enviada para o WordPress: ${filename} (ID ${data.id})`
    );

    // ========================================
    // ATUALIZAR METADADOS DA IMAGEM
    // ========================================

    const metadados = {

        title:
            tituloImagem !== undefined
                ? tituloImagem
                : (
                    tagsTexto ||
                    "Imagem da matéria"
                ),

        alt_text:
            altTexto !== undefined
                ? altTexto
                : "Imagem da matéria",

        caption:
            legendaImagem !== undefined
                ? legendaImagem
                : (
                    tagsTexto ||
                    ""
                ),

        description:
            descricaoImagem !== undefined
                ? descricaoImagem
                : (
                    tagsTexto ||
                    ""
                )
    };

    const atualizar =
        await fetch(
            `${WORDPRESS_URL}/wp-json/wp/v2/media/${data.id}`,
            {
                method: "POST",
                headers:
                    getJsonHeaders(),
                body:
                    JSON.stringify(metadados)
            }
        );

    // ========================================
    // LER RESPOSTA DOS METADADOS
    // ========================================

    const atualizarText =
        await atualizar.text();

    let imagemAtualizada;

    try {

        imagemAtualizada =
            JSON.parse(atualizarText);

    } catch (error) {

        logger.error(
            `WordPress retornou resposta inválida ao atualizar metadados. Status: ${atualizar.status}`
        );

        throw new Error(
            `WordPress retornou uma resposta inválida ao atualizar os metadados. Status: ${atualizar.status}`
        );
    }

    if (!atualizar.ok) {

        logger.error(
            "Erro ao atualizar metadados da imagem:",
            imagemAtualizada
        );

        throw new Error(
            imagemAtualizada?.message ||
            "A imagem foi enviada, mas não foi possível atualizar seus metadados."
        );
    }

    return imagemAtualizada;
}

// ========================================
// CRIAR MATÉRIA 
// ========================================

async function enviarMateriaParaWordPress(materia) {

    const errosSEO = require("../../public/js/modules/limites").violacoes(materia);
    if (errosSEO.length) throw new Error(errosSEO.map(e => e.mensagem).join("\n"));

    const destino = materia.destino === "future" ? "future" :
        materia.destino === "publish" ? "publish" : "draft";
    if (destino === "future") agendamento.validar(materia.dataAgendamento);

    const headers =
        getJsonHeaders();

    const autorId =
        await validarAutor(materia.autorId);
    const categoriaIds = [...new Set(Array.isArray(materia.categorias) ? materia.categorias : [])];
    const primaria = materia.categoriaPrimaria;
    if (!categoriaIds.length || categoriaIds.some(id => !Number.isSafeInteger(id) || id <= 0) ||
        !categoriaIds.includes(primaria)) {
        throw new Error("Escolha uma categoria primária entre as categorias selecionadas.");
    }
    const existentes = new Set((await obterCategoriasDisponiveis()).map(c => c.id));
    if (categoriaIds.some(id => !existentes.has(id))) {
        throw new Error("Uma categoria foi removida do WordPress. Gere a matéria novamente para atualizar a lista.");
    }
    const integracao = await fetch(WORDPRESS_URL + "/wp-json/m1newstv-ai/v1/categoria-primaria", { headers });
    if (!integracao.ok || (await integracao.json()).disponivel !== true) {
        throw new Error("Ative os plugins Yoast SEO e M1NewsTV AI — Categoria primária e Yoast REST no WordPress antes de enviar.");
    }

    logger.info(
        destino === "publish"
            ? `Publicando post: ${materia.titulo}`
            : destino === "future" ? `Agendando post: ${materia.titulo}` : `Criando rascunho: ${materia.titulo}`
    );

    // ========================================
    // TAGS
    // ========================================

    const tagIds = [];

    if (Array.isArray(materia.tags)) {

        for (const tag of materia.tags) {

            if (!tag || !tag.trim()) {
                continue;
            }

            const id =
                await obterOuCriarTag(
                    tag.trim()
                );

            if (id) {
                tagIds.push(id);
            }
        }
    }

    // ========================================
    // CATEGORIAS
    // ========================================

    // ========================================
    // IMAGEM DESTACADA
    // ========================================

    let imagemId = null;

    if (materia.imagem) {

        try {

            const imagemWordPress =
                await enviarImagemParaWordPress(
                    materia.imagem,
                    materia.titulo,
                    materia.tags,
                    materia.alt_text,
                    materia.imagem_titulo,
                    materia.imagem_legenda,
                    materia.imagem_descricao
                );

            if (imagemWordPress) {

                imagemId =
                    imagemWordPress.id;

                logger.info(
                    `Imagem destacada enviada. ID: ${imagemId}`
                );
            }

        } catch (error) {

            logger.error(
                "Erro ao enviar imagem:",
                error.message
            );

            // O post continua sendo criado.
        }
    }

    // ========================================
    // DADOS DO POST
    // ========================================

    const postData = {

        title:
            materia.titulo || "",

        content:
            materia.conteudo || "",

        excerpt:
            materia.descricao || "",

        slug:
            materia.slug || "",

        status:
            "draft",

        author:
            autorId,

        meta: {
            _yoast_wpseo_primary_category: String(primaria),

            _yoast_wpseo_focuskw:
                materia.frase_chave || "",

            _yoast_wpseo_metadesc:
                materia.meta_descricao || ""
        }
    };

    // ========================================
    // TAGS
    // ========================================

    if (tagIds.length > 0) {

        postData.tags =
            tagIds;
    }

    // ========================================
    // CATEGORIAS
    // ========================================

    if (categoriaIds.length > 0) {

        postData.categories =
            categoriaIds;
    }

    // ========================================
    // IMAGEM DESTACADA
    // ========================================

    if (imagemId) {

        postData.featured_media =
            imagemId;
    }

    // ========================================
    // ENVIAR POST
    // ========================================

    const response =
        await fetch(
            `${WORDPRESS_URL}/wp-json/wp/v2/posts`,
            {
                method: "POST",
                headers,
                body:
                    JSON.stringify(postData)
            }
        );

    let data =
        await response.json();

    // ========================================
    // ERRO
    // ========================================

    if (!response.ok) {

        logger.error("WordPress recusou a criação inicial do rascunho:", data);

        throw new Error(
            data.message ||
            (
                destino === "publish"
                    ? "Não foi possível publicar o post no WordPress."
                    : "Não foi possível criar o rascunho no WordPress."
            )
        );
    }

    // ========================================
    // SUCESSO
    // ========================================

    // Confirma que o Yoast recebeu o ID, antes de publicar ou agendar.
    const confirmaPrimaria = post => Number(post?.meta?._yoast_wpseo_primary_category) === primaria &&
        Array.isArray(post.categories) && categoriaIds.every(id => post.categories.includes(id)) &&
        String(post.meta?._yoast_wpseo_focuskw || "") === (materia.frase_chave || "") &&
        String(post.meta?._yoast_wpseo_metadesc || "") === (materia.meta_descricao || "");
    const id = data.id;
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error("Resposta inválida do WordPress. Confira os rascunhos antes de reenviar.");
    const endpoint = WORDPRESS_URL + "/wp-json/wp/v2/posts/" + id;
    let confirmado = false;
    try {
        const verificacao = await fetch(endpoint + "?context=edit&_fields=id,meta,categories,status,link", { headers });
        confirmado = verificacao.ok && confirmaPrimaria(await verificacao.json());
    } catch (erro) {
        // O post já existe; a mensagem abaixo identifica o rascunho.
    }
    if (!confirmado) {
        throw new Error("Post ID " + id + " criado como rascunho, mas a categoria primária ou os campos do Yoast SEO não foram confirmados. Confira no WordPress e não reenvie a mesma matéria.");
    }
    if (destino === "publish") {
        let publicacao;
        try {
            publicacao = await fetch(endpoint, {
                method: "POST", headers, body: JSON.stringify({ status: "publish" })
            });
            data = await publicacao.json();
        } catch (erro) {
            throw new Error("Post ID " + id + ": não foi possível confirmar a publicação. Confira no WordPress antes de reenviar.");
        }
        if (!publicacao.ok || data.status !== "publish") {
            throw new Error("Post ID " + id + " criado, mas o WordPress não confirmou a publicação. Confira no painel antes de reenviar.");
        }
    }

    if (destino === "future") {
        let dataAgendada;
        try {
            // Revalida após o upload da imagem e a confirmação do Yoast.
            dataAgendada = agendamento.validar(materia.dataAgendamento);
        } catch (erro) {
            throw new Error("Post ID " + id + " criado como rascunho. " + erro.message + " Ajuste a data no WordPress; não reenvie a mesma matéria.");
        }

        let resposta;
        try {
            resposta = await fetch(endpoint, {
                method: "POST", headers,
                body: JSON.stringify({ status: "future", date_gmt: dataAgendada.date_gmt })
            });
            data = await resposta.json();
        } catch (erro) {
            throw new Error("Post ID " + id + ": não foi possível confirmar o agendamento. Confira no WordPress antes de reenviar.");
        }
        if (!resposta.ok || data?.status !== "future" || data.date_gmt !== dataAgendada.date_gmt) {
            throw new Error("Post ID " + id + " criado, mas o WordPress não confirmou a data e o status do agendamento. Confira no painel antes de reenviar.");
        }
        // O permalink público ainda não está disponível.
        data.link = WORDPRESS_URL + "/wp-admin/post.php?post=" + id + "&action=edit";
    }

    logger.info(
        destino === "publish"
            ? `Post publicado com sucesso. ID ${data.id}`
            : destino === "future" ? `Post agendado com sucesso. ID ${data.id}` : `Rascunho criado com sucesso. ID ${data.id}`
    );

    return data;
}


// ========================================
// EXPORTAR
// ========================================

module.exports = {
    enviarMateriaParaWordPress,
    baixarImagem,
    obterAutoresPermitidos,
    obterCategoriasDisponiveis
};
