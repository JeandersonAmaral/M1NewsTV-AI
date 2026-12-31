const { test } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");

process.env.IA_MODEL = "openai/gpt-oss-120b";
process.env.LOG_LEVEL = "error";
let chamadas = [], resposta, avaliar, analises = [];
class FakeGroq {
    constructor() {
        this.chat = { completions: { create: async (params, options) => {
            chamadas.push({ params, options });
            if (resposta instanceof Error) throw resposta;
            return { choices: [{ message: { content: JSON.stringify(resposta) } }] };
        } } };
    }
}
const original = Module._load;
Module._load = function(name, ...args) {
    if (name === "groq-sdk") return FakeGroq;
    if (name === "./yoastService") return { analisarMateriaSEO(dados) {
        analises.push(dados);
        return avaliar(dados);
    } };
    return original.call(this, name, ...args);
};
let seo;
try { seo = require("../src/services/seoOptimizationService"); }
finally { Module._load = original; }

const materia = { titulo: "Notícia de Maricá", subtitulo: "Subtítulo", frase_chave: "Maricá", slug: "marica", meta_descricao: "Resumo", alt_text: "Foto", imagem: "https://example.org/foto.jpg", tags: ["Tag"], categorias: ["Maricá"] };
const corpoOriginal = "<p>Corpo original de Maricá</p>";
const dados = { materia, corpoOriginal, textoOriginal: "Texto original " + "X".repeat(5000) + "FIM_TESTE", fonte: "Fonte", url: "https://example.org/artigo", tituloOriginal: "Título original" };
const nota = (_identifier, score, text = "<a href='https://yoast.com'>Avaliação</a>") => ({ _identifier, score, text });
const analise = (...resultados) => ({ sucesso: true, analisadoPor: "YoastSEO.js", resultados });
function reset() { chamadas = []; analises = []; resposta = {}; }

test("não chama IA quando só restam problemas do corpo ou notas verdes", async () => {
    reset();
    avaliar = () => analise(nota("textLength", -20), nota("internalLinks", 3), nota("keyphraseLength", 9));
    const resultado = await seo.otimizarMateriaSEO(dados);
    assert.equal(chamadas.length, 0);
    assert.equal(analises.length, 1);
    assert.deepEqual(resultado.materia, materia);
    assert.equal(resultado.analiseSEO.resultados.length, 3);
});

test("SEO opcional usa uma chamada curta e valida a proposta com o Yoast", async () => {
    reset();
    avaliar = m => analise(nota("metaDescriptionLength", m.metaDescription === "Resumo" ? 3 : 6), nota("internalLinks", 3));
    resposta = { meta_descricao: "Resumo natural de Maricá", conteudo: "Não pode substituir", categorias: ["Outra"] };
    const resultado = await seo.otimizarMateriaSEO(dados);
    assert.equal(chamadas.length, 1);
    assert.equal(analises.length, 2);
    assert.equal(resultado.materia.meta_descricao, resposta.meta_descricao);
    assert.equal(resultado.analiseSEO.resultados[0].score, 6);
    assert.deepEqual(resultado.materia.categorias, materia.categorias);
    assert.equal(resultado.materia.conteudo, undefined);
    assert.ok(analises.every(a => a.conteudo.includes(corpoOriginal)));
    const { params, options } = chamadas[0];
    assert.equal(params.max_completion_tokens, 1800);
    assert.equal(params.reasoning_effort, "low");
    assert.equal(options.timeout, 15000);
    assert.equal(options.maxRetries, 0);
    assert.ok(options.signal instanceof AbortSignal);
    assert.match(params.messages[0].content, /Texto original/);
    assert.doesNotMatch(params.messages[0].content, /FIM_TESTE|internalLinks|https:\/\/yoast.com/);
});

test("falhas 429 e 503 não repetem otimização nem descartam matéria gerada", async () => {
    for (const status of [429, 503]) {
        reset();
        avaliar = () => analise(nota("metaDescriptionLength", 3));
        resposta = Object.assign(new Error("Falha simulada"), { status });
        const resultado = await seo.otimizarMateriaSEO(dados);
        assert.equal(chamadas.length, 1);
        assert.equal(analises.length, 1);
        assert.deepEqual(resultado.materia, materia);
        assert.equal(resultado.analiseSEO.resultados[0].score, 3);
    }
});

test("SEO conserva a matéria inicial se a proposta piora os resultados", async () => {
    reset();
    avaliar = m => analise(nota("metaDescriptionLength", m.metaDescription === "Resumo" ? 6 : 3));
    resposta = { meta_descricao: "Outra descrição" };
    const resultado = await seo.otimizarMateriaSEO(dados);
    assert.equal(chamadas.length, 1);
    assert.equal(analises.length, 2);
    assert.deepEqual(resultado.materia, materia);
    assert.equal(resultado.analiseSEO.resultados[0].score, 6);
});
