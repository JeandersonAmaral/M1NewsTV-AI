const { test } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");
const agendamento = require("../public/js/modules/agendamento");

process.env.WORDPRESS_URL = "https://m1newstv.com";
process.env.LOG_LEVEL = "error";
process.env.WORDPRESS_ALLOWED_AUTHOR_IDS = "71";
process.env.WORDPRESS_DEFAULT_AUTHOR_ID = "71";
const originalLoad = Module._load;
let wp, controller;
try {
    Module._load = function(name, ...args) {
        if (name === "sharp") return () => { throw Error("Imagem não utilizada neste teste"); };
        if (name === "../services/seoOptimizationService") return {otimizarMateriaSEO:()=>{throw Error("Otimização não utilizada");}};
        if (name === "../services/aiService") return {gerarMateria:()=>{throw Error("IA não utilizada");},regenerarCampo:()=>{throw Error("IA não utilizada");}};
        if (name === "../services/articleExtractor") return {extrairMateria:()=>{throw Error("Extração não utilizada");}};
        return originalLoad.call(this, name, ...args);
    };
    wp = require("../src/services/wordpressService");
    controller = require("../src/controllers/materiaController");
} finally { Module._load = originalLoad; }

test("valida o horário de Brasília e converte para UTC, inclusive mudança de dia", () => {
    const now = Date.parse("2026-12-31T20:00:00Z");
    assert.equal(agendamento.validar("2026-12-31T23:30", now).date_gmt, "2027-01-01T02:30:00");
    assert.equal(agendamento.validar("2027-01-01T08:00", now).date_gmt, "2027-01-01T11:00:00");
    assert.equal(agendamento.minimo(now), "2026-12-31T17:02");
    assert.equal(agendamento.minimo(now + 1000), "2026-12-31T17:03");
    assert.equal(agendamento.formatar("2027-01-01T08:00"), "01/01/2027 às 08:00 (horário de Brasília)");
    for (const invalido of ["2027-02-30T10:00","2027-01-01T24:00","2027-01-01T08:00Z","",undefined,{}]) {
        assert.throws(() => agendamento.validar(invalido, now), /data e (?:a )?hora/);
    }
    for (const cedo of ["2026-12-30T10:00", "2026-12-31T17:01"]) {
        assert.throws(() => agendamento.validar(cedo, now), /2 minutos/);
    }
    assert.doesNotThrow(() => agendamento.validar("2026-12-31T17:02", now));
});

const dataFutura = () => agendamento.minimo(Date.now() + 86400000);
const base = () => ({
    titulo: "Notícia de teste", conteudo: "<p>Texto</p>", descricao: "Descrição",
    categorias: [9,10], categoriaPrimaria: 10, autorId: 71,
    destino: "future", dataAgendamento: dataFutura(), revisado: true
});

test("servidor rejeita agendamento vazio ou inválido antes de consultar o WordPress", async t => {
    let chamadas = 0;
    t.mock.method(globalThis, "fetch", async () => { chamadas++; throw Error("Não deve acessar WordPress"); });
    for (const valor of ["","2020-01-01T12:00","2027-02-30T10:00"]) {
        const dados = {...base(),dataAgendamento:valor};
        const res = {status(n){this.code=n;return this;},json(obj){this.body=obj;return this;}};
        await controller.enviarMateria({body:dados},res);
        assert.equal(res.code,400);
        assert.equal(res.body.sucesso,false);
        await assert.rejects(wp.enviarMateriaParaWordPress(dados), /data e (?:a )?hora/);
    }
    assert.equal(chamadas,0);
});

test("agendamento usa rascunho, confirma Yoast, agenda com date_gmt e verifica a resposta", async t => {
    let etapas = [], gravado, modo = "ok";
    const materia = base();
    const gmt = agendamento.validar(materia.dataAgendamento).date_gmt;
    t.mock.method(globalThis, "fetch", async (url, options = {}) => {
        const u = new URL(url);
        if (u.pathname.endsWith("/users/me")) return Response.json({id:71,name:"Maricá ON"});
        if (u.pathname.endsWith("/users")) return Response.json([{id:71,name:"Maricá ON"}]);
        if (u.pathname.endsWith("/categories")) return Response.json([{id:9,name:"Maricá"},{id:10,name:"Mobilidade"}]);
        if (u.pathname.endsWith("/categoria-primaria")) return Response.json({disponivel:true});
        if (u.pathname.endsWith("/posts")) {
            etapas.push("criar");
            const body = JSON.parse(options.body);
            assert.equal(body.status,"draft");
            assert.equal(body.date_gmt,undefined);
            assert.equal(body.meta._yoast_wpseo_primary_category,"10");
            assert.deepEqual(body.categories,[9,10]);
            gravado = {...body,id:123};
            return Response.json(gravado);
        }
        if (u.pathname.endsWith("/posts/123")) {
            if (options.method === "POST") {
                etapas.push("agendar");
                assert.deepEqual(JSON.parse(options.body),{status:"future",date_gmt:gmt});
                const status = modo === "status errado" ? "publish" : "future";
                const date_gmt = modo === "data errada" ? "2000-01-01T00:00:00" : gmt;
                return Response.json({...gravado,status,date_gmt});
            }
            etapas.push("conferir");
            return Response.json(modo === "yoast errado" ? {...gravado,meta:{}} : gravado);
        }
        throw Error("URL não prevista: " + url);
    });
    const res = {status(n){this.code=n;return this;},json(obj){this.body=obj;return this;}};
    await controller.enviarMateria({body:materia},res);
    assert.equal(res.body.sucesso,true);
    assert.equal(res.body.status,"future");
    assert.equal(res.body.link,"https://m1newstv.com/wp-admin/post.php?post=123&action=edit");
    assert.deepEqual(etapas,["criar","conferir","agendar"]);

    for (modo of ["status errado","data errada","yoast errado"]) {
        etapas = [];
        await assert.rejects(wp.enviarMateriaParaWordPress(materia), /Post ID 123/);
        assert.deepEqual(etapas, modo === "yoast errado" ? ["criar","conferir"] : ["criar","conferir","agendar"]);
    }
});

test("se a antecedência deixa de ser suficiente durante o envio, mantém rascunho e informa o ID", async t => {
    let now = Date.parse("2026-12-31T20:00:00Z");
    t.mock.method(Date,"now",()=>now);
    const materia = {...base(),dataAgendamento:"2026-12-31T17:04"};
    let criado = false;
    let transicoes = 0;
    t.mock.method(globalThis, "fetch", async (url,options={}) => {
        const u = new URL(url);
        if (u.pathname.endsWith("/users/me")) return Response.json({id:71,name:"Maricá ON"});
        if (u.pathname.endsWith("/users")) return Response.json([{id:71,name:"Maricá ON"}]);
        if (u.pathname.endsWith("/categories")) return Response.json([{id:9,name:"Maricá"},{id:10,name:"Mobilidade"}]);
        if (u.pathname.endsWith("/categoria-primaria")) return Response.json({disponivel:true});
        if (u.pathname.endsWith("/posts")) {
            criado = true;
            return Response.json({id:123,status:"draft"});
        }
        if (u.pathname.endsWith("/posts/123")) {
            if (options.method === "POST") { transicoes++; throw Error("Não deve agendar"); }
            now += 3 * 60000;
            return Response.json({id:123,status:"draft",categories:[9,10],meta:{_yoast_wpseo_primary_category:"10"}});
        }
        throw Error("URL não prevista: " + url);
    });
    await assert.rejects(wp.enviarMateriaParaWordPress(materia), /Post ID 123 criado como rascunho.*2 minutos/);
    assert.equal(criado,true);
    assert.equal(transicoes,0);
});

test("interface alterna campos, exige data válida, envia agendamento e limpa os campos", async () => {
    const dom = new JSDOM(fs.readFileSync("public/index.html","utf8"),{url:"https://ai.m1newstv.com/",runScripts:"outside-only"});
    const w = dom.window;
    const doc = w.document;
    const avisos = [], confirmacoes = [], envios = [];
    let confirmar = true;
    try {
        w.localStorage.setItem("token","fake-token");
        w.alert = s => avisos.push(s);
        w.confirm = s => { confirmacoes.push(s); return confirmar; };
        w.scrollTo = () => {};
        w.HTMLElement.prototype.scrollIntoView = () => {};
        w.fetch = async (url,options) => {
            if (url === "/api/autores") return {ok:true,json:async()=>({sucesso:true,autorPadrao:7,autores:[{id:7,name:"Maricá ON"}]})};
            if (url === "/api/materias") return {ok:true,json:async()=>({
                sucesso:true,
                materiaOriginal:{texto:"Texto da fonte",imagem:null},
                materiaGerada:{titulo:"Notícia de teste",descricao:"Descrição",subtitulo:"Subtítulo",conteudo:"<p>Texto</p>",tags:["Maricá"],categorias:["Maricá"],frase_chave:"Maricá",slug:"noticia",meta_descricao:"Resumo",alt_text:"Imagem"},
                categoriasDisponiveis:[{id:11,name:"Maricá",parent:0}]
            })};
            if (url === "/api/materias/rascunho") {
                const body = JSON.parse(options.body);
                envios.push(body);
                return {ok:true,json:async()=>({sucesso:true,id:123,link:"https://m1newstv.com/wp-admin/post.php?post=123&action=edit",status:body.destino})};
            }
            throw Error("Chamada não prevista: " + url);
        };
        w.eval(Array.from(doc.querySelectorAll('script[src^="/"]'),s=>fs.readFileSync("public"+s.getAttribute("src"),"utf8")).join("\n;\n"));
        await new Promise(r=>setTimeout(r,20));
        const modo = doc.getElementById("destino");
        const campo = doc.getElementById("dataAgendamento");
        const painel = doc.getElementById("camposAgendamento");
        const enviar = doc.getElementById("enviar");
        const trocar = valor => {modo.value=valor;modo.dispatchEvent(new w.Event("change"));};
        const gerar = async () => {
            doc.getElementById("url").value="https://example.org/noticia";
            doc.getElementById("gerar").click();
            await new Promise(r=>setTimeout(r,30));
            doc.getElementById("autorizacaoConteudo").checked=true;
        };

        await gerar();
        assert.equal(modo.value,"publish");
        assert.equal(painel.classList.contains("hidden"),true);
        assert.equal(campo.disabled,true);
        trocar("future");
        assert.equal(painel.classList.contains("hidden"),false);
        assert.equal(campo.disabled,false);
        assert.equal(campo.required,true);
        assert.match(enviar.textContent,/Agendar matéria/);
        enviar.click();
        assert.match(avisos.at(-1),/Informe a data e a hora/);
        campo.value = "2000-01-01T08:00";
        enviar.click();
        assert.match(avisos.at(-1),/2 minutos/);
        assert.equal(envios.length,0);

        campo.value = dataFutura();
        trocar("draft");
        assert.equal(painel.classList.contains("hidden"),true);
        assert.equal(campo.required,false);
        assert.match(enviar.textContent,/rascunho/i);
        enviar.click();
        await new Promise(r=>setTimeout(r,20));
        assert.equal(envios[0].destino,"draft");
        assert.equal(envios[0].dataAgendamento,undefined);

        doc.getElementById("limpar").click();
        assert.equal(campo.value,"");
        assert.equal(modo.value,"publish");
        await gerar();
        trocar("future");
        campo.value = dataFutura();
        const escolhida = campo.value;
        confirmar = false;
        enviar.click();
        assert.equal(envios.length,1);
        assert.match(confirmacoes.at(-1),/horário de Brasília/);
        confirmar = true;
        enviar.click();
        await new Promise(r=>setTimeout(r,20));
        assert.equal(envios.length,2);
        assert.equal(envios[1].destino,"future");
        assert.equal(envios[1].dataAgendamento,escolhida);
        assert.equal(envios[1].categoriaPrimaria,11);
        assert.match(enviar.textContent,/Matéria agendada/);
        assert.match(avisos.at(-1),/Matéria agendada com sucesso/);
        assert.match(doc.getElementById("abrirRascunho").href,/wp-admin\/post.php/);
        doc.getElementById("limpar").click();
        assert.equal(campo.value,"");
        assert.equal(modo.value,"publish");
        assert.equal(painel.classList.contains("hidden"),true);
        assert.match(enviar.textContent,/Publicar matéria/);
    } finally { w.close(); }
});
