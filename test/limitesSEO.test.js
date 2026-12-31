const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const limites = require("../public/js/modules/limites");
const { JSDOM } = require("jsdom");

test("limites editoriais: caracteres, palavras e corpo livre", () => {
    for (const [campo, { max }] of Object.entries(limites.CAMPOS)) {
        assert.equal(limites.violacoes({ [campo]: "a".repeat(max) }).length, 0);
        assert.equal(limites.violacoes({ [campo]: "a".repeat(max + 1) })[0].campo, campo);
    }
    assert.equal(limites.CAMPOS.frase_chave.max,45);
    assert.equal(limites.CAMPOS.frase_chave.maxPalavras,4);
    assert.equal(limites.CAMPOS.meta_descricao.max,140);
    assert.equal(limites.contarPalavras("Réveillon de Maricá 2027"),4);
    assert.equal(limites.contarPalavras("São Silvestre, Rio de Janeiro"),5);
    assert.equal(limites.contarPalavras("novo-ano   de Maricá"),4);
    assert.match(limites.violacoes({frase_chave:"um dois três quatro cinco"})[0].mensagem,/5 palavras, máximo de 4/);
    assert.equal(limites.violacoes({frase_chave:"Réveillon de Maricá 2027"}).length,0);
    assert.equal(limites.violacoes({conteudo:"a".repeat(50000)}).length,0);
    assert.equal(limites.violacoes({meta_descricao:"Curta"}).length,0);
    assert.match(limites.instrucoes(), /140 caracteres/);
    assert.match(limites.instrucoes(), /4 PALAVRAS NO TOTAL/);
});

test("interface testa os dois limites, inclusive valores colados ou inseridos pela IA", () => {
    const dom = new JSDOM(fs.readFileSync("public/index.html","utf8"), { runScripts:"outside-only" });
    try {
        const w = dom.window, avisos = [];
        w.alert = s => avisos.push(s);
        for (const file of ["limites","seo"]) w.eval(fs.readFileSync("public/js/modules/" + file + ".js","utf8"));
        for (const [campo, regra] of Object.entries(limites.CAMPOS))
            assert.equal(w.document.getElementById(campo).maxLength, regra.max);
        const meta = w.document.getElementById("meta_descricao");
        const foco = w.document.getElementById("frase_chave");
        meta.value = "x".repeat(141);
        foco.value = "um dois três quatro cinco";
        w.atualizarContadoresSEO();
        assert.match(w.document.getElementById("contadorMeta").textContent, /141 \/ 140/);
        assert.match(w.document.getElementById("contador-frase_chave").textContent, /5 \/ 4 palavras/);
        assert.equal(w.validarLimitesEditoriais(), false);
        assert.match(avisos[0], /Frase-chave foco/);
        assert.match(avisos[0], /Meta descrição/);
        meta.value = "x".repeat(130); foco.value = "Réveillon de Maricá 2027";
        assert.equal(w.validarLimitesEditoriais(), true);
        assert.equal(meta.getAttribute("aria-invalid"),"false");
        assert.equal(foco.getAttribute("aria-invalid"),"false");
    } finally { dom.window.close(); }
});

test("IA tenta duas revisões, preservando os demais campos; regeneração não aceita excesso", async () => {
    let respostas = [], prompts = [];
    const original = Module._load;
    class FakeGroq {
        constructor() {
            this.chat = { completions: { create: async ({ messages }) => {
                prompts.push(messages[0].content);
                if (!respostas.length) throw new Error("Chamada não esperada");
                return {choices:[{message:{content:JSON.stringify(respostas.shift())}}]};
            } } };
        }
    }
    Module._load = function(name,...args) {
        return name === "groq-sdk" ? FakeGroq : original.call(this,name,...args);
    };
    let ai;
    try { ai = require("../src/services/aiService"); }
    finally { Module._load = original; }
    const curta = "x".repeat(130);
    respostas = [
        {titulo:"x".repeat(61), descricao:"Descrição", subtitulo:"Subtítulo", frase_chave:"Um dois três quatro cinco", slug:"marica-on", meta_descricao:"x".repeat(150),alt_text:"Foto",categorias:["Maricá"],tags:["Maricá"]},
        {titulo:"Novidade em Maricá",frase_chave:"Um dois três quatro cinco",meta_descricao:curta,descricao:"Não deve substituir"},
        {frase_chave:"Novidade em Maricá"}
    ];
    const materia = await ai.gerarMateria("Título original", "Texto integral", ["Maricá"]);
    assert.equal(materia.titulo,"Novidade em Maricá");
    assert.equal(materia.meta_descricao,curta);
    assert.equal(materia.frase_chave,"Novidade em Maricá");
    assert.equal(materia.descricao,"Descrição");
    assert.deepEqual(materia.categorias,["Maricá"]);
    assert.equal(limites.violacoes(materia).length,0);
    assert.equal(prompts.length,3);
    assert.match(prompts[0],/máximo absoluto de 140/);
    assert.match(prompts[2],/5 palavras, máximo de 4/);
    respostas = Array(3).fill({meta_descricao:"x".repeat(141)});
    await assert.rejects(ai.regenerarCampo("meta_descricao",materia),/140/);
    assert.equal(respostas.length,0);
    respostas = Array(3).fill({frase_chave:"Um dois três quatro cinco"});
    await assert.rejects(ai.regenerarCampo("frase_chave",materia),/máximo de 4/);
    assert.equal(respostas.length,0);
});

test("controlador e integração WordPress rejeitam excesso antes de publicar", async t => {
    const original = Module._load;
    Module._load = function(name,...args) {
        if (name === "sharp") return () => { throw Error("Imagem não utilizada neste teste"); };
        if (name === "../services/articleExtractor") return {extrairMateria:()=>{throw Error("Extração não utilizada");}};
        return original.call(this,name,...args);
    };
    let wp, controller;
    try {
        wp = require("../src/services/wordpressService");
        controller = require("../src/controllers/materiaController");
    } finally { Module._load = original; }
    let chamadas = 0;
    t.mock.method(globalThis,"fetch",async()=>{chamadas++;throw Error("A API WordPress não deve ser chamada");});
    const dados = {titulo:"Teste",conteudo:"Texto",revisado:true,destino:"publish",frase_chave:"Um dois três quatro cinco",meta_descricao:"x".repeat(141)};
    await assert.rejects(wp.enviarMateriaParaWordPress(dados),/máximo de 4/);
    const res = {status(n){this.code=n;return this;},json(obj){this.body=obj;return this;}};
    await controller.enviarMateria({body:dados},res);
    assert.equal(res.code,400);
    assert.equal(res.body.sucesso,false);
    assert.match(res.body.mensagem,/máximo de 4/);
    assert.match(res.body.mensagem,/máximo de 140/);
    assert.equal(chamadas,0);
});
