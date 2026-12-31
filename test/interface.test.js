const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');

test('interface preenche a matéria com dados do servidor', async () => {
    const html = fs.readFileSync('public/index.html','utf8');
    const dom = new JSDOM(html,{ url:'https://ai.m1newstv.com/',runScripts:'outside-only' });
    const {window:w} = dom;
    try {
        const calls = [];
        const avisos = [];
        w.localStorage.setItem('token','fake-token');
        w.alert = s => avisos.push(s);
        w.confirm = () => true;
        w.HTMLElement.prototype.scrollIntoView = () => {};
        w.fetch = async (url, options) => {
            calls.push({url,options});
            if (url==='/api/autores') return {ok:true,json:async()=>({sucesso:true,autorPadrao:7,autores:[{id:7,name:'Maricá ON'}]})};
            if (url==='/api/materias') return {ok:true,json:async()=>({sucesso:true,
                materiaOriginal:{texto:'Texto da fonte',imagem:'https://example.org/capa.jpg',imagem_credito:'Foto: Ana Lima'},
                materiaGerada:{titulo:'Notícia de teste',descricao:'Descrição',subtitulo:'Subtítulo',conteudo:'<p>Texto</p>',tags:['Maricá'],categorias:['Maricá'],frase_chave:'Maricá',slug:'noticia',meta_descricao:'Resumo',alt_text:'Imagem',analiseSEO:{sucesso:true,resultados:[{_identifier:'externalLinks',score:9,text:'Links externos encontrados'}]}},
                categoriasDisponiveis:[{id:11,name:'Maricá',parent:0},{id:12,name:'Brasil',parent:0}]})};
            if (url==='/api/materias/rascunho') return {ok:true,json:async()=>({sucesso:true,id:2,link:'https://m1newstv.com/?p=2',status:'publish'})};
            throw Error('Chamada não prevista: '+url);
        };
        // Execute classic scripts together to share lexical scope, as in the browser.
        w.eval(Array.from(w.document.querySelectorAll('script[src^="/"]'), s => fs.readFileSync('public'+s.getAttribute('src'),'utf8')).join('\n;\n'));
        await new Promise(r=>setTimeout(r,20));
        assert.equal(w.document.getElementById('autor').value,'7');
        w.document.getElementById('url').value='https://example.org/noticia';
        w.document.getElementById('gerar').click();
        await new Promise(r=>setTimeout(r,30));
        assert.equal(w.document.getElementById('titulo').value,'Notícia de teste');
        assert.equal(w.document.getElementById('imagemLegenda').value,'Foto: Ana Lima');
        assert.ok(w.document.querySelector('.seo-analise-card'));
        assert.equal(w.document.getElementById('instagram_titulo'), null);
        assert.equal(w.document.querySelector('#categorias input:checked').value,'Maricá');
        const primaria = w.document.getElementById('categoriaPrimaria');
        assert.equal(primaria.value,'11');
        const brasil = [...w.document.querySelectorAll('#categorias input')].find(c=>c.value==='Brasil');
        brasil.checked=true;
        brasil.dispatchEvent(new w.Event('change'));
        assert.equal(primaria.value,'');
        assert.deepEqual([...primaria.options].map(o=>o.value),['','11','12']);
        primaria.value='12';
        brasil.checked=false;
        brasil.dispatchEvent(new w.Event('change'));
        assert.equal(primaria.value,'11');
        brasil.checked=true;
        brasil.dispatchEvent(new w.Event('change'));
        primaria.value='12';
        assert.equal(w.document.getElementById('destino').value,'publish');
        assert.match(w.document.getElementById('enviar').textContent,/Publicar/i);
        w.document.getElementById('destino').value='draft';
        w.document.getElementById('destino').dispatchEvent(new w.Event('change'));
        assert.match(w.document.getElementById('enviar').textContent,/rascunho/i);
        w.document.getElementById('destino').value='publish';
        w.document.getElementById('destino').dispatchEvent(new w.Event('change'));
        assert.match(w.document.getElementById('enviar').textContent,/Publicar/i);
        w.document.getElementById('enviar').click();
        assert.match(avisos.at(-1),/Confirme a revisão/);
        assert.equal(calls.filter(c=>c.url==='/api/materias/rascunho').length,0);
        w.document.getElementById('autorizacaoConteudo').checked=true;
        primaria.value='';
        w.document.getElementById('enviar').click();
        assert.match(avisos.at(-1),/categoria primária/);
        primaria.value='12';
        const destino = w.document.getElementById('destino');
        destino.value='publish';
        destino.dispatchEvent(new w.Event('change'));
        assert.match(w.document.getElementById('enviar').textContent,/publicar/i);
        w.document.getElementById('enviar').click();
        await new Promise(r=>setTimeout(r,20));
        const body=JSON.parse(calls.find(c=>c.url==='/api/materias/rascunho').options.body);
        assert.deepEqual(body.categorias,[11,12]);
        assert.equal(body.categoriaPrimaria,12);
        assert.equal(body.imagem_legenda,'Foto: Ana Lima');
    } finally { w.close(); }
});
