// ========================================
// ENVIO PARA O WORDPRESS
// ========================================
//
// Responsável por:
// - Coletar os dados atuais da matéria
// - Coletar tags e categorias
// - Validar os dados
// - Confirmar rascunho, publicação ou agendamento
// - Enviar a matéria para o WordPress
// - Exibir o resultado do envio
// ========================================

// ========================================
// ELEMENTO
// ========================================

const botaoEnvio =
    document.getElementById("enviar");

// ========================================
// ENVIAR PARA O WORDPRESS
// ========================================

botaoEnvio.addEventListener(
    "click",
    async () => {

        // ========================================
        // PEGAR DADOS ATUAIS
        // ========================================

        const titulo =
            tituloInput.value.trim();

        const descricao =
            descricaoInput.value.trim();

        const subtitulo =
            subtituloInput.value.trim();

        const conteudo =
            editor.innerHTML.trim();

        const slug =
            document.getElementById("slug").value.trim();

        const frase_chave =
            document.getElementById("frase_chave").value.trim();

        const meta_descricao =
            document
                .getElementById("meta_descricao")
                .value
                .trim();

        const autorId =
            Number(autorSelect.value);

        const destino =
            destinoSelect.value;

        const dataAgendamento =
            destino === "future" ? document.getElementById("dataAgendamento").value : undefined;

        // ========================================
        // METADADOS DA IMAGEM
        // ========================================

        const metadadosImagem =
            obterMetadadosImagem();

        // ========================================
        // PEGAR TAGS
        // ========================================

        const tags =
            Array.from(
                tagsContainer.querySelectorAll(
                    "span"
                )
            )
                .map(
                    elemento =>
                        elemento.textContent.trim()
                )
                .filter(
                    tag =>
                        tag.length > 0
                );

        // ========================================
        // PEGAR CATEGORIAS
        // ========================================

        const categoriasSelecionadas =
            Array.from(
                categoriasContainer.querySelectorAll(
                    'input[type="checkbox"]:checked'
                )
            )
                .map(
                    checkbox =>
                        Number(checkbox.dataset.categoriaId)
                );
        const categoriaPrimaria = Number(document.getElementById("categoriaPrimaria").value);

        // ========================================
        // VALIDAÇÃO
        // ========================================

        if (window.materiaFicticia || urlInput.value.trim().toUpperCase() === "TESTE") {
            alert("O modo TESTE é fictício e não pode ser enviado ao WordPress.");
            return;
        }
        if (!document.getElementById("autorizacaoConteudo").checked) {
            alert("Confirme a revisão e as permissões de uso do texto e da imagem antes de enviar.");
            return;
        }
        if (!Number.isInteger(autorId) || autorId <= 0) {
            alert("Carregue os autores do WordPress e selecione um autor válido.");
            return;
        }
        if (!window.validarLimitesEditoriais()) return;

        if (!titulo) {

            alert(
                "O título da matéria é obrigatório."
            );

            tituloInput.focus();

            return;

        }

        if (!conteudo) {

            alert(
                "O conteúdo da matéria está vazio."
            );

            editor.focus();

            return;

        }

        if (!categoriasSelecionadas.length) {
            alert("Selecione pelo menos uma categoria.");
            return;
        }
        if (!categoriasSelecionadas.includes(categoriaPrimaria)) {
            alert("Escolha a categoria primária entre as categorias selecionadas.");
            document.getElementById("categoriaPrimaria").focus();
            return;
        }

        // ========================================
        // CONFIRMAÇÃO
        // ========================================

        if (destino === "future") {
            try {
                window.M1NewsAgendamento.validar(dataAgendamento);
            } catch (error) {
                alert(error.message);
                document.getElementById("dataAgendamento").focus();
                return;
            }
        }

        const confirmar = confirm(
            destino === "publish"
                ? "Deseja publicar esta matéria no WordPress?"
                : destino === "future"
                    ? "Deseja agendar esta matéria para " + window.M1NewsAgendamento.formatar(dataAgendamento) + "?"
                    : "Deseja enviar esta matéria para o WordPress como rascunho?"
        );

        if (!confirmar) {
            return;
        }

        // ========================================
        // ESTADO DO BOTÃO
        // ========================================

        botaoEnvio.disabled =
            true;

        const textoOriginal =
            botaoEnvio.textContent;

        botaoEnvio.textContent =
            "Enviando...";

        try {

            const response =
                await fetchAutenticado(
                    "/api/materias/rascunho",
                    {
                        method: "POST",

                        headers: {
                            "Content-Type":
                                "application/json"
                        },

                        body: JSON.stringify({

                            titulo,

                            descricao,

                            subtitulo,

                            conteudo,

                            slug,

                            frase_chave,

                            meta_descricao,

                            autorId,

                            destino,
                            ...(destino === "future" ? { dataAgendamento } : {}),
                            revisado: true,

                            tags,

                            categorias:
                                categoriasSelecionadas,

                            categoriaPrimaria,

                            imagem:
                                obterImagemMateria() ||
                                null,

                            imagem_titulo:
                                metadadosImagem.titulo,

                            alt_text:
                                metadadosImagem.alt_text,

                            imagem_legenda:
                                metadadosImagem.legenda,

                            imagem_descricao:
                                metadadosImagem.descricao

                        })

                    }
                );

            if (!response) {

                return;

            }

            const data =
                await response.json();

            // ========================================
            // VERIFICAR RESPOSTA
            // ========================================

            if (
                !response.ok ||
                !data.sucesso
            ) {

                throw new Error(
                    data.mensagem ||
                    "Erro ao enviar a matéria."
                );

            }

            // ========================================
            // SUCESSO
            // ========================================

            const foiPublicado =
                data.status === "publish";
            const foiAgendado =
                data.status === "future";

            botaoEnvio.textContent =
                foiPublicado
                    ? "Post publicado ✓"
                    : foiAgendado ? "Matéria agendada ✓" : "Rascunho criado ✓";

            botaoEnvio.classList.remove(
                "bg-slate-950",
                "hover:bg-slate-800",
                "dark:bg-white",
                "dark:hover:bg-gray-200"
            );

            botaoEnvio.classList.add(
                "bg-emerald-600",
                "hover:bg-emerald-700"
            );

            // ========================================
            // LINK PARA O WORDPRESS
            // ========================================

            const linkExistente =
                document.getElementById(
                    "abrirRascunho"
                );

            if (linkExistente) {

                linkExistente.remove();

            }

            const abrirRascunho =
                document.createElement(
                    "a"
                );

            abrirRascunho.id =
                "abrirRascunho";

            abrirRascunho.href =
                data.link;

            abrirRascunho.target =
                "_blank";

            abrirRascunho.rel =
                "noopener noreferrer";

            abrirRascunho.textContent =
                foiPublicado
                    ? "Abrir post no WordPress →"
                    : foiAgendado ? "Editar matéria agendada no WordPress →" : "Abrir rascunho no WordPress →";

            abrirRascunho.className =
                "inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-700 transition hover:bg-slate-50";

            botaoEnvio.parentElement.appendChild(
                abrirRascunho
            );

            // ========================================
            // MENSAGEM
            // ========================================

            alert(
                foiPublicado
                    ? `Post publicado com sucesso!\n\nID: ${data.id}`
                    : foiAgendado
                        ? `Matéria agendada com sucesso!\n\n${window.M1NewsAgendamento.formatar(dataAgendamento)}\nID: ${data.id}`
                        : `Rascunho criado com sucesso!\n\nID: ${data.id}`
            );

        } catch (error) {

            console.error(
                "Erro ao enviar matéria:",
                error
            );

            alert(
                "Não foi possível enviar a matéria para o WordPress.\n\n" +
                error.message
            );

            botaoEnvio.disabled =
                false;

            botaoEnvio.textContent =
                textoOriginal;
            window.m1NewsSincronizarDestino();

        }

    }
);



// Mantém o texto do botão de acordo com o modo selecionado.
(() => {
    const selector = document.getElementById("destino");
    const button = document.getElementById("enviar");
    const painel = document.getElementById("camposAgendamento");
    const campo = document.getElementById("dataAgendamento");
    const atualizarMinimo = () => { campo.min = window.M1NewsAgendamento.minimo(); };
    campo.addEventListener("focus", atualizarMinimo);
    window.m1NewsSincronizarDestino = () => {
        const agendando = selector.value === "future";
        painel.classList.toggle("hidden", !agendando);
        campo.disabled = !agendando;
        campo.required = agendando;
        if (agendando) atualizarMinimo();
        if (button.disabled) return;
        button.textContent = agendando ? "Agendar matéria" :
            selector.value === "publish" ? "Publicar matéria" : "Enviar rascunho";
    };
    selector?.addEventListener("change", window.m1NewsSincronizarDestino);
    window.m1NewsSincronizarDestino();
})();
