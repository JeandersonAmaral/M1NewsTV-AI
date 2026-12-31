# Changelog — M1NewsTV AI

O projeto adota versionamento semântico.

## [2.9.0] — 2026-12-31

### Adicionado
- Agendamento no WordPress em horário de Brasília (UTC-3), além de publicar ou salvar como rascunho.
- Categorias reais do WordPress, com hierarquia e escolha de categoria primária do Yoast.
- Confirmação dos metadados do Yoast antes de publicar ou agendar.
- Extração do crédito da foto para a legenda; vínculo da fonte via link.
- Limites editoriais compartilhados, contadores e revisões automáticas.
- Edição de links por seleção e Ctrl+K, com remoção preservando formatação.
- Plugins WordPress M1NewsTV AI — Categoria primária e Yoast REST e M1NewsTV — Recalcular SEO de Matérias.
- Cadastro de novos usuários mediante código de convite; login e contas existentes preservados.
- Testes automatizados e versão exibida no painel.

### Preservado
- Identidade visual, logotipo, regras editoriais específicas e integração da M1NewsTV.
- Análise e otimização local via YoastSEO.js. As otimizações não substituem campos por valores que violem os limites.
- Autores originais e ID 58 como padrão; configuração opcional por ambiente.
- Credenciais, banco, modelo de IA configurado, upload de imagens e regras de acesso existentes.
- Sem nova dependência obrigatória.

### Corrigido
- O teste de conexão WordPress passa a consultar dados sem criar posts.
- O modo TESTE não pode enviar uma matéria fictícia ao WordPress.
- As notas reais de SEO/legibilidade são processadas pelo plugin complementar, sem forçar notas verdes.

## [2.8 Beta] — indicação anterior no painel
- O pacote original usava 1.0.0, enquanto o cabeçalho exibia v2.8 - Beta; a versão 2.9.0 sincroniza a numeração dos arquivos com a sequência visível.
- Versão original da M1NewsTV AI, incluindo extração, editor, publicação e análise/otimização automática via YoastSEO.js.
