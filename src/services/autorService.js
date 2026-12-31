const AUTORES = {
    FRANCISCO: { id: 26, nome: "Francisco Carvalho" },
    JEANDERSON: { id: 48, nome: "Jeanderson Amaral" },
    GABRIELLA: { id: 27, nome: "Gabriella Carvalho" },
    AI: { id: 58, nome: "M1NewsTV AI" },
    LETICIA: {id: 59, nome:"Letícia Pimentel"},
    M1NEWS: { id: 1, nome: "M1NewsTV" }
};

function parseIds(valor) {
    return [...new Set(String(valor || "").split(",").map(id => Number(id.trim())).filter(id => Number.isSafeInteger(id) && id > 0))];
}

const idsConfigurados = String(process.env.WORDPRESS_ALLOWED_AUTHOR_IDS || "").trim();
const AUTORES_PERMITIDOS = idsConfigurados ? parseIds(idsConfigurados) : Object.values(AUTORES).map(autor => autor.id);
if (!AUTORES_PERMITIDOS.length) throw Error("Configure pelo menos um ID válido de autor da M1NewsTV.");

const AUTOR_PADRAO = Number(process.env.WORDPRESS_DEFAULT_AUTHOR_ID || AUTORES.AI.id);

module.exports = {
    parseIds,
    AUTORES,
    AUTORES_PERMITIDOS,
    AUTOR_PADRAO
};
