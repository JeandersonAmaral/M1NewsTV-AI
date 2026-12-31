const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
process.env.WORDPRESS_URL = "https://m1newstv.com";
process.env.LOG_LEVEL = "error";
delete process.env.WORDPRESS_ALLOWED_AUTHOR_IDS;
delete process.env.WORDPRESS_DEFAULT_AUTHOR_ID;

const original = Module._load;
let prompts=[], respostas=[];
class FakeGroq {
    constructor() {this.chat={completions:{create:async ({messages})=>{
        prompts.push(messages[0].content);
        if (!respostas.length) throw Error("Chamada IA inesperada");
        return {choices:[{message:{content:JSON.stringify(respostas.shift())}}]};
    }}};}
}
Module._load = function(name,...args){
    if(name==="sharp") return ()=>{throw Error("Imagem não utilizada");};
    if(name==="groq-sdk") return FakeGroq;
    return original.call(this,name,...args);
};
const wp = require("../src/services/wordpressService");
const ai = require("../src/services/aiService");
const controller = require("../src/controllers/materiaController");
const seo = require("../src/services/seoOptimizationService");
Module._load = original;
const {criarPromptMateria} = require("../src/prompts/materiaPrompts");
const {AUTORES_PERMITIDOS,AUTOR_PADRAO,parseIds} = require("../src/services/autorService");
const {analisarMateriaSEO} = require("../src/services/yoastService");

test("M1 conserva a lista de autores e o padrão da redação",()=>{
    assert.deepEqual(AUTORES_PERMITIDOS,[26,48,27,58,59,1]);
    assert.equal(AUTOR_PADRAO,58);
    assert.deepEqual(parseIds("58, 58, 1, nan, 0"),[58,1]);
});

test("prompt conserva as regras M1 e utiliza categorias atuais",()=>{
    const p=criarPromptMateria("Título","Texto",["Codemar","FaceNews","Maricá"]);
    assert.match(p,/M1NewsTV/);
    assert.match(p,/- Codemar/);
    assert.match(p,/- FaceNews/);
    assert.match(p,/- Maricá/);
    assert.doesNotMatch(p,/assistente de redação jornalística do Maricá ON/);
    assert.match(p,/140 caracteres/);
});

test("IA filtra categorias desconhecidas e mantém categorias específicas da M1",async()=>{
    respostas=[{titulo:"Notícia de teste",descricao:"Resumo",subtitulo:"Subtítulo",tags:["Maricá"],categorias:["Codemar","FaceNews","Inventada","Codemar"],frase_chave:"Maricá",slug:"noticia",meta_descricao:"Resumo",alt_text:"Foto"}];
    const result=await ai.gerarMateria("Título original","Texto",["Codemar","FaceNews"]);
    assert.deepEqual(result.categorias,["Codemar","FaceNews"]);
    assert.equal(result.conteudo,undefined);
});

test("YoastSEO.js real da M1 continua funcionando em português",()=>{
    const analise=analisarMateriaSEO({titulo:"Mobilidade em Maricá",conteudo:"<p>Mobilidade em Maricá é o assunto desta notícia.</p>",slug:"mobilidade-marica",metaDescription:"Mobilidade em Maricá é o assunto desta notícia.",focusKeyword:"Mobilidade em Maricá"});
    assert.equal(analise.sucesso,true);
    assert.equal(analise.analisadoPor,"YoastSEO.js");
    assert.ok(analise.resultados.length>0);
    assert.ok(analise.resultados.every(r=>typeof r.score==="number"));
});

test("otimização automática M1 preserva corpo e recusa título original e campos fora dos limites",async()=>{
    const materia={titulo:"Novo título em Maricá",subtitulo:"Subtítulo",descricao:"Descrição",frase_chave:"Maricá",slug:"marica",meta_descricao:"Resumo",alt_text:"Foto",tags:["Tag"],categorias:["Codemar"],imagem:null};
    const corpoOriginal="<p>Texto original preservado em Maricá.</p>";
    respostas=[{titulo:"Título original",subtitulo:"Subtítulo",frase_chave:"Um dois três quatro cinco",slug:"marica",meta_descricao:"a".repeat(141),alt_text:"Foto",conteudo:"injetado",categorias:["Outra"]}];
    const antes=prompts.length;
    const resultado=await seo.otimizarMateriaSEO({materia,corpoOriginal,fonte:"Fonte",url:"https://example.org/noticia",tituloOriginal:"Título original"});
    assert.deepEqual(resultado.materia,materia);
    assert.equal(resultado.analiseSEO.sucesso,true);
    assert.equal(respostas.length,0);
    assert.match(prompts[antes],/Texto original preservado/);
    assert.match(prompts[antes],/máximo absoluto de 140/);
});

test("WordPress M1: consulta paginada, autor válido, rascunho e publicação após confirmar metadados",async t=>{
    let gravado,criacoes=0,publicacoes=0,disponivel=true,confirmar=true;
    t.mock.method(globalThis,"fetch",async(url,opts={})=>{
        const u=new URL(url);
        assert.equal(u.hostname,"m1newstv.com");
        if (u.pathname.endsWith("/users")) {
            assert.match(u.searchParams.get("include"),/58/);
            return Response.json([{id:58,name:"M1NewsTV AI"},{id:26,name:"Editor"}]);
        }
        if (u.pathname.endsWith("/categories"))
            return Response.json(u.searchParams.get("page")==="1" ? [{id:9,name:"Maricá",parent:0}] : [{id:10,name:"Codemar",parent:0}],{headers:{"x-wp-totalpages":"2"}});
        if(u.pathname.endsWith("/categoria-primaria")){
            assert.equal(u.pathname,"/wp-json/m1newstv-ai/v1/categoria-primaria");
            return Response.json({disponivel});
        }
        if(u.pathname.endsWith("/posts")){
            criacoes++;
            const body=JSON.parse(opts.body);
            assert.equal(body.status,"draft");
            assert.deepEqual(body.categories,[9,10]);
            assert.equal(body.meta._yoast_wpseo_primary_category,"10");
            assert.equal(body.meta._yoast_wpseo_focuskw,"Maricá");
            assert.equal(body.meta._yoast_wpseo_metadesc,"Resumo");
            gravado={...body,id:123};
            return Response.json(gravado);
        }
        if(u.pathname.endsWith("/posts/123")){
            if(opts.method==="POST"){
                publicacoes++;
                assert.equal(gravado.author,26);
                assert.deepEqual(JSON.parse(opts.body),{status:"publish"});
                return Response.json({...gravado,status:"publish"});
            }
            return Response.json(confirmar?gravado:{...gravado,meta:{...gravado.meta,_yoast_wpseo_metadesc:""}});
        }
        throw Error("URL não prevista: "+url);
    });
    const base={titulo:"Teste",conteudo:"Texto",categorias:[9,10],categoriaPrimaria:10,frase_chave:"Maricá",meta_descricao:"Resumo"};
    assert.deepEqual(await wp.obterAutoresPermitidos(),[{id:26,name:"Editor"},{id:58,name:"M1NewsTV AI"}]);
    assert.deepEqual((await wp.obterCategoriasDisponiveis()).map(c=>c.name),["Maricá","Codemar"]);
    await assert.rejects(wp.enviarMateriaParaWordPress({...base,autorId:71}),/autor selecionado não está autorizado/);
    await assert.rejects(wp.enviarMateriaParaWordPress({...base,categoriaPrimaria:99}),/categoria primária/);
    await assert.rejects(wp.enviarMateriaParaWordPress({...base,categorias:[9,10,99]}),/categoria foi removida/);
    disponivel=false;
    await assert.rejects(wp.enviarMateriaParaWordPress(base),/Ative os plugins/);
    assert.equal(criacoes,0);
    disponivel=true;
    assert.equal((await wp.enviarMateriaParaWordPress(base)).status,"draft");
    assert.equal(gravado.author,58);
    assert.equal((await wp.enviarMateriaParaWordPress({...base,autorId:26,destino:"publish"})).status,"publish");
    confirmar=false;
    await assert.rejects(wp.enviarMateriaParaWordPress({...base,autorId:26,destino:"publish"}),/categoria primária ou os campos do Yoast SEO não foram confirmados/);
    assert.equal(publicacoes,1);
    // Teste de conexão não publica nem cria rascunhos.
    const res={status(n){this.code=n;return this;},json(obj){this.body=obj;return this;}};
    const antes=criacoes;
    await controller.testarWordPress({},res);
    assert.equal(res.body.sucesso,true);
    assert.equal(criacoes,antes);
});

test("interface preserva logo M1, modo padrão e integração Yoast local",()=>{
    const html=fs.readFileSync("public/index.html","utf8");
    assert.match(html,/M1_logo\.png/);
    assert.match(html,/value="publish" selected/);
    assert.match(html,/value="future"/);
    assert.match(html,/id="categoriaPrimaria"/);
    assert.doesNotMatch(html,/logo-dark\.svg|value="58"/);
    assert.match(fs.readFileSync("public/js/modules/seo.js","utf8"),/exibirAnaliseSEO/);
    assert.match(fs.readFileSync(".env.example","utf8"),/GROQ_API_KEY=/);
});
