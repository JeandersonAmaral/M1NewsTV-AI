const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {JSDOM}=require("jsdom");
const codigo=fs.readFileSync("public/js/modules/links.js","utf8");
function ambiente(html) {
    const dom=new JSDOM('<div id="rolagem"><div contenteditable="true" id="editor">'+html+'</div></div>',{url:"https://assistente.example/",runScripts:"outside-only",pretendToBeVisual:true});
    const w=dom.window, editor=w.document.getElementById("editor"), avisos=[], prompts=[];
    w.alert=texto=>avisos.push(texto);
    w.prompt=(...args)=>{prompts.push(args);return "https://m1newstv.com/noticia/";};
    w.eval(codigo);
    const selecionar=(inicio,start,fim=inicio,end)=>{
        const r=w.document.createRange();
        r.setStart(inicio,start); r.setEnd(fim,end);
        const sel=w.getSelection(); sel.removeAllRanges(); sel.addRange(r);
        w.document.dispatchEvent(new w.Event("selectionchange"));
        return r;
    };
    return {dom,w,editor,avisos,prompts,selecionar};
}
test("remover link mantém texto, formatação, cursor e rolagem",()=>{
    const a=ambiente('<p>Antes <a href="https://exemplo.com"><strong>Maricá</strong> ON</a> depois.</p>');
    const {dom,w,editor}=a;
    try {
        const container=w.document.getElementById("rolagem");
        container.scrollTop=350; editor.scrollTop=210;
        let y=880, opcoes, inputs=0;
        Object.defineProperty(w,"scrollY",{get:()=>y,configurable:true});
        w.scrollTo=opts=>{y=opts.top;};
        editor.focus=opts=>{opcoes=opts;container.scrollTop=0;editor.scrollTop=0;y=0;};
        editor.addEventListener("input",()=>inputs++);
        editor.querySelector("a").dispatchEvent(new w.MouseEvent("mouseover",{bubbles:true}));
        const remover=w.document.getElementById("identificadorLinkRemover");
        assert.equal(remover.dispatchEvent(new w.MouseEvent("mousedown",{bubbles:true,cancelable:true,button:0})),false);
        remover.click();
        assert.equal(editor.querySelector("a"),null);
        assert.equal(editor.textContent,"Antes Maricá ON depois.");
        assert.equal(editor.querySelector("strong").textContent,"Maricá");
        assert.equal(container.scrollTop,350);
        assert.equal(editor.scrollTop,210);
        assert.equal(y,880);
        assert.equal(opcoes.preventScroll,true);
        assert.equal(w.getSelection().isCollapsed,true);
        assert.ok(editor.contains(w.getSelection().anchorNode));
        assert.equal(inputs,1);
    } finally {dom.window.close();}
});
test("selecionar texto, inserir URL e conservar formatação e corpo",()=>{
    const {dom,w,editor,selecionar}=ambiente("<p>Notícia de <strong>Maricá</strong> ON.</p>");
    try {
        const p=editor.querySelector("p"), strong=p.querySelector("strong");
        const antes=editor.textContent;
        selecionar(p.firstChild,11,strong.firstChild,6);
        const texto=w.getSelection().toString();
        w.document.getElementById("monInserirLink").click();
        const link=editor.querySelector("a");
        assert.equal(link.getAttribute("href"),"https://m1newstv.com/noticia/");
        assert.equal(link.textContent,texto);
        assert.equal(link.querySelector("strong").textContent,"Maricá");
        assert.equal(editor.textContent,antes);
        assert.equal(w.getSelection().isCollapsed,true);
    } finally {dom.window.close();}
});
test("Ctrl+K funciona e endereço sem protocolo se torna HTTPS",()=>{
    const {dom,w,editor,selecionar}=ambiente("<p>Maricá ON</p>");
    try {
        selecionar(editor.querySelector("p").firstChild,0,editor.querySelector("p").firstChild,6);
        w.prompt=()=>"m1newstv.com/noticia";
        const e=new w.KeyboardEvent("keydown",{key:"k",ctrlKey:true,cancelable:true,bubbles:true});
        assert.equal(editor.dispatchEvent(e),false);
        assert.equal(editor.querySelector("a").href,"https://m1newstv.com/noticia");
    } finally {dom.window.close();}
});
test("URL inválida, seleção entre blocos e âncoras aninhadas são rejeitadas",()=>{
    const {dom,w,editor,avisos,selecionar}=ambiente('<p>Maricá <a href="https://example.com">ON</a>.</p><p>Outra frase.</p>');
    try {
        const p=editor.querySelector("p"), p2=editor.querySelectorAll("p")[1];
        const antes=editor.innerHTML;
        selecionar(p.firstChild,0,p.firstChild,6);
        w.prompt=()=>"javascript:alert(1)";
        w.document.getElementById("monInserirLink").click();
        assert.match(avisos.pop(),/endereço válido/i);
        assert.equal(editor.innerHTML,antes);
        selecionar(p.firstChild,0,p2.firstChild,5);
        w.document.getElementById("monInserirLink").click();
        assert.match(avisos.pop(),/parágrafo|bloco/i);
        selecionar(p.querySelector("a").firstChild,0,p.querySelector("a").firstChild,2);
        w.document.getElementById("monInserirLink").click();
        assert.match(avisos.pop(),/já contém um link/i);
        assert.equal(editor.innerHTML,antes);
    } finally {dom.window.close();}
});
test("cancelar não modifica texto ou seleção; selecionar texto fora do editor é recusado",()=>{
    const {dom,w,editor,avisos,selecionar}=ambiente("<p>Maricá ON</p>");
    try{
        const t=editor.querySelector("p").firstChild;
        selecionar(t,0,t,6);
        w.prompt=()=>null;
        w.document.getElementById("monInserirLink").click();
        assert.equal(editor.innerHTML,"<p>Maricá ON</p>");
        assert.equal(w.getSelection().toString(),"Maricá");
        const outro=w.document.createElement("p");
        outro.textContent="fora"; w.document.body.appendChild(outro);
        selecionar(outro.firstChild,0,outro.firstChild,4);
        w.document.getElementById("monInserirLink").click();
        assert.match(avisos.pop(),/Selecione primeiro/i);
    }finally{dom.window.close();}
});
