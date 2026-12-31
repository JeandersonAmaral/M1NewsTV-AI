(function (root, factory) {
    const api = factory();
    if (typeof module === "object" && module.exports) module.exports = api;
    else root.M1NewsLimites = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
    const CAMPOS = Object.freeze({
        titulo: Object.freeze({ nome: "Título", max: 60 }),
        descricao: Object.freeze({ nome: "Descrição", max: 160 }),
        subtitulo: Object.freeze({ nome: "Subtítulo", max: 150 }),
        frase_chave: Object.freeze({ nome: "Frase-chave foco", max: 45, maxPalavras: 4 }),
        slug: Object.freeze({ nome: "Endereço amigável (slug)", max: 75 }),
        meta_descricao: Object.freeze({ nome: "Meta descrição", max: 140, idealMin: 120, alvoMin: 125, alvoMax: 135 })
    });
    // Uma regra editorial conservadora: contamos inclusive conectivos, números
    // e termos separados por hífen. Não depende de dicionários diferentes.
    function contarPalavras(valor) {
        return (String(valor ?? "").normalize("NFC").match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) || []).length;
    }
    function violacoes(dados) {
        return Object.entries(CAMPOS).flatMap(([campo, regra]) => {
            const valor = dados?.[campo];
            if (valor == null) return [];
            const quantidade = typeof valor === "string" ? valor.length : null;
            const palavras = contarPalavras(typeof valor === "string" ? valor : "");
            const problemas = [];
            if (quantidade === null) problemas.push("informe um texto válido");
            else {
                if (quantidade > regra.max) problemas.push(quantidade + " caracteres, máximo de " + regra.max);
                if (regra.maxPalavras && palavras > regra.maxPalavras)
                    problemas.push(palavras + " palavras, máximo de " + regra.maxPalavras);
                if (regra.maxPalavras && quantidade > 0 && !palavras)
                    problemas.push("informe uma expressão com pelo menos uma palavra");
            }
            return problemas.length ? [{campo, ...regra, quantidade, palavras, mensagem: regra.nome + ": " + problemas.join("; ") + "."}] : [];
        });
    }
    function instrucoes(campos = Object.keys(CAMPOS)) {
        const regras = campos.filter(c => CAMPOS[c]).map(c => {
            const r = CAMPOS[c];
            return "- " + c + ": máximo absoluto de " + r.max + " caracteres (contando espaços)." +
                (c === "meta_descricao" ? " Escreva uma frase completa de preferência entre 125 e 135 caracteres; mínimo recomendado 120. Use a frase-chave de forma natural, sem repetições nem variáveis do Yoast." : "") +
                (c === "frase_chave" ? " Escolha de 2 a 3 palavras, no máximo 4 PALAVRAS NO TOTAL, incluindo artigos, preposições e números. Use uma expressão curta específica que de preferência apareça no título e no texto. Ex.: 'Réveillon de Maricá', 'Tarifa Zero Maricá'. Não use uma frase inteira nem lista de termos." : "") +
                (c === "slug" ? " Use palavras curtas, minúsculas, sem acentos, separadas por hífens." : "") +
                (c === "titulo" ? " Prefira a frase-chave perto do início quando natural." : "");
        });
        return regras.length ? "\n\nLIMITES EDITORIAIS OBRIGATÓRIOS DO M1NEWSTV\n" +
            regras.join("\n") +
            "\nConte caracteres e palavras antes de responder. Reescreva de modo natural, sem cortar palavras, inventar fatos ou sacrificar informação essencial. Preserve o sentido e as instruções anteriores." : "";
    }
    return { CAMPOS, contarPalavras, violacoes, instrucoes };
});
