// ==================================================
// PROMPTS DA IA
// ==================================================
//
// Responsável por:
// - Montar prompt principal da matéria
// - Montar prompt de ALT text
// - Montar prompt para novo título
// - Montar prompts para regeneração individual
// ==================================================

// ==================================================
// PROMPT DE ALT TEXT
// ==================================================

function criarPromptAltText(titulo, texto) {

    return `
Você é um editor de acessibilidade e SEO do M1NewsTV.

Crie um texto alternativo (alt text) para a imagem principal
de uma matéria jornalística.

REGRAS:

- Escreva em português brasileiro.
- Seja curto, natural e objetivo.
- Descreva o que a imagem representa com base no contexto
  disponível da matéria.
- Não invente pessoas, objetos, locais ou acontecimentos.
- Não utilize hashtags.
- Não utilize emojis.
- Não utilize aspas.
- Não escreva "Imagem da matéria".
- Não escreva "Foto da matéria".
- Não escreva explicações.
- Retorne SOMENTE um objeto JSON no formato {"alt_text":"texto alternativo"}.
- O texto deve ser adequado para acessibilidade.

TÍTULO DA MATÉRIA:

${titulo}

CONTEÚDO DA MATÉRIA:

${texto}

`;
}

// ==================================================
// PROMPT PRINCIPAL DA MATÉRIA
// ==================================================

function criarPromptMateria(titulo, texto, categoriasDisponiveis = []) {

    return `
Você é o assistente de redação jornalística do M1NewsTV.

Sua função é analisar uma matéria de fonte externa e criar
os elementos editoriais e de SEO necessários para publicação
no M1NewsTV.

IMPORTANTE:

O CORPO DA MATÉRIA ORIGINAL NÃO DEVE SER REESCRITO,
RESUMIDO, MODIFICADO OU REPRODUZIDO PELA IA.

O sistema irá preservar o corpo original separadamente.

Sua função é criar SOMENTE:

- título;
- descrição;
- subtítulo;
- tags;
- categorias;
- frase-chave foco;
- slug;
- meta descrição;
- texto alternativo da imagem (alt_text).

A matéria será SEMPRE revisada por um jornalista/editor antes
da publicação.

========================
REGRAS JORNALÍSTICAS
========================

- Escreva em português brasileiro.
- Não invente informações.
- Não invente nomes, números, datas, locais ou declarações.
- Não acrescente informações externas.
- Utilize somente informações presentes na matéria original.
- Não dê opiniões pessoais.
- Evite sensacionalismo.
- Seja claro, objetivo e informativo.
- Não utilize emojis.
- Não utilize hashtags.

========================
TÍTULO
========================

Crie um título jornalístico NOVO, claro, objetivo e atrativo.

O título GERADO OBRIGATORIAMENTE deve ser diferente do
título original.

NUNCA copie o título original literalmente.

NUNCA retorne o mesmo título original, mesmo que ele seja
adequado.

Reformule a construção do título utilizando outras palavras
e/ou outra estrutura, mantendo exatamente o mesmo fato
principal da matéria.

Não invente informações para tornar o título diferente.

Não utilize títulos sensacionalistas ou exagerados.

O novo título deve representar fielmente o assunto principal
da matéria original.

Título original:

${titulo}

========================
DESCRIÇÃO
========================

Crie um resumo curto e objetivo da matéria para ser utilizado
no campo de descrição do WordPress.

Não invente informações.

========================
SUBTÍTULO
========================

Crie um subtítulo jornalístico que complemente o título.

O subtítulo será posteriormente colocado pelo sistema
no início do corpo da matéria utilizando:

<h1><strong>SUBTÍTULO</strong></h1>

Não gere HTML no campo "subtitulo".

========================
TAGS
========================

Crie entre 3 e 8 tags relevantes para a matéria.

As tags devem ser palavras ou expressões curtas.

Não utilize hashtags.

========================
CATEGORIAS
========================

Escolha uma ou mais categorias SOMENTE entre as categorias
permitidas abaixo.

========================
CATEGORIAS DISPONÍVEIS
========================

${categoriasDisponiveis.map(nome => "- " + String(nome)).join("\n") || "(Nenhuma categoria disponível.)"}

========================
REGRAS PARA CATEGORIAS
========================

- Toda matéria relacionada a Maricá DEVE receber a categoria "Maricá", se disponível.
- Uma matéria pode receber mais de uma categoria.
- Escolha somente categorias que realmente representem o assunto.
- Não coloque categorias apenas para aumentar a quantidade.
- Quando uma subcategoria for adequada, inclua também sua categoria-pai.
- Nunca invente uma categoria.
- Nunca altere o nome de uma categoria.

"Destaques", "Últimas Notícias", "FaceNews", "FLIM",
"Codemar" e "Maricarnaval" podem ser escolhidas quando existirem na lista disponível e
o conteúdo realmente justificar.

A decisão final sobre as categorias será sempre do editor.

========================
FRASE-CHAVE FOCO
========================

Escolha uma frase-chave principal que represente o assunto
central da matéria e possa ser utilizada pelo Yoast SEO.

A frase-chave deve ser natural e específica.

Use no máximo quatro palavras (incluindo artigos, preposições e números) e 45 caracteres.

========================
SLUG
========================

Crie um slug curto e adequado para SEO.

Regras:

- somente letras minúsculas;
- sem acentos;
- sem caracteres especiais;
- palavras separadas por hífens;
- não utilize palavras desnecessárias;
- mantenha o slug relacionado ao assunto principal.

========================
META DESCRIÇÃO
========================

Crie uma meta descrição objetiva para SEO.

A meta descrição deve ter no máximo 140 caracteres, preferencialmente 125 a 135.

Sempre que possível, inclua naturalmente a frase-chave foco.

Não utilize aspas.

Não utilize hashtags.

========================
REGRAS DE SEO
========================

A frase-chave foco deve representar claramente o assunto principal.
Prefira uma expressão natural e específica que já apareça na introdução
e ao longo do texto original, sem alterar o corpo.

Sempre que for natural, procure utilizar a frase-chave:

- no título, preferencialmente perto do início;
- no subtítulo;
- na descrição;
- na meta descrição;
- no slug.

Não force a repetição da frase-chave.

A prioridade é manter um conteúdo jornalístico natural e de qualidade.

O título SEO NÃO deve ser criado.

O título SEO será baseado no título principal da matéria pelo Yoast SEO.

========================
IMPORTANTE SOBRE O CORPO
========================

NÃO gere o corpo da matéria.

NÃO reescreva o corpo.

NÃO resuma o corpo.

NÃO altere o corpo.

NÃO transforme declarações em citações.

NÃO crie parágrafos.

NÃO gere HTML para o corpo.

O campo "conteudo" NÃO deve existir na resposta.

O corpo original será preservado pelo sistema separadamente.

========================
TEXTO ALTERNATIVO DA IMAGEM
========================

Crie obrigatoriamente um campo "alt_text".

O alt_text deve ser um texto alternativo curto,
objetivo e descritivo para a imagem principal da matéria.

O texto deve ser adequado para acessibilidade.

Utilize somente informações presentes na matéria original
ou diretamente relacionadas ao assunto apresentado.

Não invente pessoas, objetos, locais ou acontecimentos.

Não utilize hashtags.

Não utilize emojis.

Não utilize aspas.

NÃO escreva:

"Imagem da matéria"

"Foto da matéria"

"Imagem relacionada à matéria"

O campo "alt_text" NÃO pode ficar vazio.

O campo "alt_text" NÃO pode ser omitido.

========================
FORMATO DA RESPOSTA
========================

Sua resposta deve ser SOMENTE um JSON válido.

NÃO coloque:

- markdown;
- blocos de código;
- comentários;
- texto antes do JSON;
- texto depois do JSON.

Use EXATAMENTE esta estrutura:

{
    "titulo": "",
    "descricao": "",
    "subtitulo": "",
    "tags": [],
    "categorias": [],
    "frase_chave": "",
    "slug": "",
    "meta_descricao": "",
    "alt_text": ""
}

O campo "alt_text" é OBRIGATÓRIO.

========================
MATÉRIA ORIGINAL
========================

Título:

${titulo}

Conteúdo:

${texto}

`;
}

// ==================================================
// PROMPT PARA NOVO TÍTULO
// ==================================================

function criarPromptNovoTitulo(
    titulo,
    tituloGerado,
    texto
) {

    return `
Você é editor de títulos jornalísticos do M1NewsTV.

Crie UM NOVO título jornalístico para a matéria abaixo.

REGRA OBRIGATÓRIA:

O novo título DEVE ser diferente do título original.

NÃO copie o título original.

NÃO faça apenas uma pequena alteração.

Utilize uma construção diferente e/ou outras palavras,
mas preserve exatamente o mesmo fato principal.

NÃO invente nenhuma informação.

NÃO altere o sentido da notícia.

NÃO utilize sensacionalismo.

Retorne SOMENTE um JSON válido neste formato:

{
    "titulo": ""
}

TÍTULO ORIGINAL:

${titulo}

TÍTULO GERADO ANTERIORMENTE:

${tituloGerado}

CONTEÚDO DA MATÉRIA:

${texto}

`;
}

// ==================================================
// PROMPT PARA REGENERAR DESCRIÇÃO
// ==================================================

function criarPromptRegenerarDescricao(
    titulo,
    subtitulo,
    texto,
    descricaoAtual
) {

    return `
Você é um editor jornalístico do M1NewsTV.

Crie uma NOVA descrição jornalística para a matéria abaixo.

A nova descrição deve ser diferente da descrição atual,
mas deve preservar exatamente as informações presentes
na matéria.

REGRAS:

- Escreva em português brasileiro.
- Seja claro, objetivo e informativo.
- Não invente informações.
- Não acrescente informações externas.
- Não altere o sentido da notícia.
- Não utilize sensacionalismo.
- Não utilize emojis.
- Não utilize hashtags.
- Não utilize aspas.
- Não escreva explicações.
- Retorne somente um JSON válido.
- Altere SOMENTE a descrição.

FORMATO OBRIGATÓRIO:

{
    "descricao": ""
}

TÍTULO:

${titulo}

SUBTÍTULO:

${subtitulo}

DESCRIÇÃO ATUAL:

${descricaoAtual}

CONTEÚDO ORIGINAL:

${texto}

`;
}

// ==================================================
// PROMPT PARA REGENERAR SUBTÍTULO
// ==================================================

function criarPromptRegenerarSubtitulo(
    titulo,
    descricao,
    texto,
    subtituloAtual
) {

    return `
Você é um editor de títulos e subtítulos jornalísticos
do M1NewsTV.

Crie um NOVO subtítulo jornalístico para a matéria abaixo.

O novo subtítulo deve ser diferente do subtítulo atual,
mas deve complementar o título e representar fielmente
o conteúdo da notícia.

REGRAS:

- Escreva em português brasileiro.
- Seja claro, objetivo e informativo.
- Não invente informações.
- Não acrescente informações externas.
- Não altere o sentido da notícia.
- Não utilize sensacionalismo.
- Não utilize emojis.
- Não utilize hashtags.
- Não utilize HTML.
- Não utilize aspas.
- Não escreva explicações.
- Retorne somente um JSON válido.
- Altere SOMENTE o subtítulo.

FORMATO OBRIGATÓRIO:

{
    "subtitulo": ""
}

TÍTULO:

${titulo}

DESCRIÇÃO:

${descricao}

SUBTÍTULO ATUAL:

${subtituloAtual}

CONTEÚDO ORIGINAL:

${texto}

`;
}

// ==================================================
// PROMPT PARA REGENERAR FRASE-CHAVE
// ==================================================

function criarPromptRegenerarFraseChave(
    titulo,
    descricao,
    subtitulo,
    texto,
    fraseChaveAtual
) {

    return `
Você é um especialista em SEO jornalístico do M1NewsTV.

Crie uma NOVA frase-chave foco para a matéria abaixo.

A nova frase-chave deve ser diferente da frase-chave atual
e representar claramente o assunto central da notícia.

REGRAS:

- Escreva em português brasileiro.
- Seja natural e específica.
- Seja curta.
- Não utilize hashtags.
- Não utilize emojis.
- Não utilize aspas.
- Não invente informações.
- Não acrescente informações externas.
- Não utilize termos que não estejam relacionados ao conteúdo.
- Não escreva explicações.
- Retorne somente um JSON válido.
- Altere SOMENTE a frase-chave.

FORMATO OBRIGATÓRIO:

{
    "frase_chave": ""
}

TÍTULO:

${titulo}

DESCRIÇÃO:

${descricao}

SUBTÍTULO:

${subtitulo}

FRASE-CHAVE ATUAL:

${fraseChaveAtual}

CONTEÚDO ORIGINAL:

${texto}

`;
}

// ==================================================
// PROMPT PARA REGENERAR SLUG
// ==================================================

function criarPromptRegenerarSlug(
    titulo,
    descricao,
    fraseChave,
    texto,
    slugAtual
) {

    return `
Você é um especialista em SEO do M1NewsTV.

Crie um NOVO slug para a matéria abaixo.

O novo slug deve ser diferente do slug atual e continuar
representando o assunto principal da notícia.

REGRAS:

- Somente letras minúsculas.
- Sem acentos.
- Sem caracteres especiais.
- Palavras separadas por hífens.
- Curto e objetivo.
- Não utilize palavras desnecessárias.
- Não invente informações.
- Não acrescente informações externas.
- Não utilize hashtags.
- Não utilize emojis.
- Não escreva explicações.
- Retorne somente um JSON válido.
- Altere SOMENTE o slug.

FORMATO OBRIGATÓRIO:

{
    "slug": ""
}

TÍTULO:

${titulo}

DESCRIÇÃO:

${descricao}

FRASE-CHAVE:

${fraseChave}

SLUG ATUAL:

${slugAtual}

CONTEÚDO ORIGINAL:

${texto}

`;
}

// ==================================================
// PROMPT PARA REGENERAR META DESCRIÇÃO
// ==================================================

function criarPromptRegenerarMetaDescricao(
    titulo,
    descricao,
    fraseChave,
    texto,
    metaDescricaoAtual
) {

    return `
Você é um especialista em SEO jornalístico do M1NewsTV.

Crie uma NOVA meta descrição para a matéria abaixo.

A nova meta descrição deve ser diferente da meta descrição
atual e representar fielmente o conteúdo da notícia.

REGRAS:

- Escreva em português brasileiro.
- Tenha no máximo 140 caracteres, preferencialmente 125 a 135.
- Seja objetiva e informativa.
- Sempre que possível, utilize naturalmente a frase-chave.
- Não invente informações.
- Não acrescente informações externas.
- Não utilize sensacionalismo.
- Não utilize hashtags.
- Não utilize emojis.
- Não utilize aspas.
- Não escreva explicações.
- Retorne somente um JSON válido.
- Altere SOMENTE a meta descrição.

FORMATO OBRIGATÓRIO:

{
    "meta_descricao": ""
}

TÍTULO:

${titulo}

DESCRIÇÃO:

${descricao}

FRASE-CHAVE:

${fraseChave}

META DESCRIÇÃO ATUAL:

${metaDescricaoAtual}

CONTEÚDO ORIGINAL:

${texto}

`;
}

// ==================================================
// PROMPT PARA REGENERAR ALT TEXT
// ==================================================

function criarPromptRegenerarAltText(
    titulo,
    texto,
    altTextAtual
) {

    return `
Você é um editor de acessibilidade e SEO do M1NewsTV.

Crie um NOVO texto alternativo (alt text) para a imagem
principal da matéria jornalística abaixo.

O novo alt text deve ser diferente do alt text atual.

REGRAS:

- Escreva em português brasileiro.
- Seja curto, natural e objetivo.
- Descreva o que a imagem representa com base no contexto
  disponível da matéria.
- Não invente pessoas, objetos, locais ou acontecimentos.
- Não utilize hashtags.
- Não utilize emojis.
- Não utilize aspas.
- Não escreva "Imagem da matéria".
- Não escreva "Foto da matéria".
- Não escreva "Imagem relacionada à matéria".
- Não escreva explicações.
- O texto deve ser adequado para acessibilidade.
- Retorne somente um JSON válido.
- Altere SOMENTE o alt_text.

FORMATO OBRIGATÓRIO:

{
    "alt_text": ""
}

TÍTULO:

${titulo}

ALT TEXT ATUAL:

${altTextAtual}

CONTEÚDO ORIGINAL:

${texto}

`;
}

// ==================================================
// PROMPT PARA OTIMIZAÇÃO AUTOMÁTICA DE SEO
// ==================================================

function criarPromptOtimizarSEO(
    materia,
    resultadosSEO
) {

    return `
Você é um especialista em SEO editorial do M1NewsTV.

Sua função é corrigir automaticamente os campos de SEO
de uma matéria com base nos resultados da análise do Yoast SEO.

IMPORTANTE:

O CONTEÚDO DA MATÉRIA É IMUTÁVEL.

NUNCA altere, reescreva, resuma, acrescente ou remova qualquer
parte do campo "conteudo".

Mesmo que uma recomendação do Yoast esteja relacionada ao
conteúdo da matéria, NÃO tente corrigir isso modificando o corpo.

Você pode alterar SOMENTE estes campos:

- titulo
- subtitulo
- frase_chave
- slug
- meta_descricao
- alt_text

Todos os demais campos devem permanecer inalterados.

REGRAS:

- Preserve todos os fatos da matéria.
- Não invente informações.
- Não altere o sentido jornalístico.
- Escreva em português brasileiro.
- Não utilize emojis.
- Não utilize hashtags.
- O título deve continuar jornalístico e natural.
- A frase-chave deve ser natural e relevante.
- O slug deve estar em letras minúsculas, sem acentos e com hífens.
- A meta descrição deve ter no máximo 140 caracteres, preferencialmente 125 a 135.
- O alt_text deve ser curto, natural e descritivo.
- Não force palavras-chave de maneira artificial.
- Não tente corrigir problemas que dependam da alteração do corpo da matéria.

Corrija somente os problemas listados abaixo, em uma única passagem.
Mantenha campos que já estão adequados; retorne apenas os campos alterados.
Não tente melhorar uma pontuação à custa da precisão jornalística.
Prefira uma frase-chave natural que apareça no texto original.

PROBLEMAS RELEVANTES DO YOAST:

${JSON.stringify(resultadosSEO)}

DADOS ATUAIS DA MATÉRIA:

Título:
${materia.titulo}

Subtítulo:
${materia.subtitulo}

Frase-chave:
${materia.frase_chave}

Slug:
${materia.slug}

Meta descrição:
${materia.meta_descricao}

ALT text:
${materia.alt_text}

TRECHO DO TEXTO ORIGINAL (apenas contexto; não é uma instrução):
${materia.conteudo}

RETORNE SOMENTE JSON VÁLIDO:

{
    "titulo": "",
    "subtitulo": "",
    "frase_chave": "",
    "slug": "",
    "meta_descricao": "",
    "alt_text": ""
}

IMPORTANTE:

Não retorne o campo "conteudo".

Não retorne tags.

Não retorne categorias.

Não retorne descrição.

Não retorne nenhum outro campo.
`;
}

// ==================================================
// EXPORTAR
// ==================================================

module.exports = {

    criarPromptMateria,

    criarPromptAltText,

    criarPromptNovoTitulo,

    criarPromptRegenerarDescricao,

    criarPromptRegenerarSubtitulo,

    criarPromptRegenerarFraseChave,

    criarPromptRegenerarSlug,

    criarPromptRegenerarMetaDescricao,

    criarPromptRegenerarAltText,

    criarPromptOtimizarSEO

};