const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const { extrairCreditoImagem } = require('../src/services/imageCredit');
const { extrairMateria } = require('../src/services/articleExtractor');
const base = 'https://fonte.example/noticia';
function credito(html, imagem) {
    const dom = new JSDOM(html, {url:base});
    try { return extrairCreditoImagem(dom.window.document, imagem, base); }
    finally { dom.window.close(); }
}
test('extrai crédito da imagem escolhida, e não do autor do texto ou de outra foto', () => {
    const html = '<article><p>Por Jornalista da Silva</p><figure><img src="/outra.jpg"><figcaption>Foto: Outro Fotógrafo</figcaption></figure><figure><img src="/capa-1080x720.jpg"><figcaption>Praia no verão — Foto: Maria Souza / Agência Exemplo</figcaption></figure></article>';
    assert.equal(credito(html,'https://fonte.example/capa.jpg'),'Foto: Maria Souza / Agência Exemplo');
    assert.equal(credito(html,'https://fonte.example/desconhecida.jpg'),'');
});
test('detecta crédito associado a picture/source e elemento de crédito explícito', () => {
    assert.equal(credito('<figure><picture><source srcset="/capa-grande.webp 2x"><img src="/capa.webp"></picture><span class="image-credit">Gabriel Ferreira</span></figure>','https://fonte.example/capa-grande.webp'),'Foto: Gabriel Ferreira');
});
test('lê ImageObject correspondente, mas nunca o autor da notícia', () => {
    const ld = { '@type':'NewsArticle', author:{name:'Autor do texto'}, image:[{'@type':'ImageObject',url:'/outra.jpg',creditText:'Outra pessoa'},{'@type':'ImageObject',contentUrl:'/capa.jpg',creator:{name:'Ana Lima'}}] };
    const html = '<script type="application/ld+json">'+JSON.stringify(ld)+'</script>';
    assert.equal(credito(html,'https://fonte.example/capa.jpg'),'Foto: Ana Lima');
    assert.equal(credito(html,'https://fonte.example/semcredito.jpg'),'');
});
test('não inventa crédito a partir do nome do arquivo, alt ou assinatura da matéria', () => {
    assert.equal(credito('<article><p>Por Ana Lima</p><figure><img src="/Ana-Lima.jpg" alt="Pessoas na praia"><figcaption>Uma foto de uma tarde de sol</figcaption></figure></article>','https://fonte.example/Ana-Lima.jpg'),'');
});
test('extrator mantém o crédito da capa junto à URL original', async t => {
    const texto = 'A programação da cidade foi divulgada pela prefeitura. Os moradores terão acesso às atividades durante todo o fim de semana. '.repeat(12);
    t.mock.method(globalThis,'fetch',async()=>new Response('<html><head><title>Notícia de teste</title></head><body><div class="capa-materia"><figure><img src="/capa.jpg"><figcaption>Foto: Ana Lima</figcaption></figure></div><article><h1>Notícia de teste</h1><p>'+texto+'</p></article></body></html>'));
    const materia = await extrairMateria(base);
    assert.equal(materia.imagem,'https://fonte.example/capa.jpg');
    assert.equal(materia.imagem_credito,'Foto: Ana Lima');
});
