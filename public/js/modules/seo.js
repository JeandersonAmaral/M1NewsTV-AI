// ========================================
// SEO
// ========================================
//
// Responsável por:
// - Atualizar o contador do título
// - Atualizar o contador da meta descrição
// - Controlar os campos de SEO
// - Exibir a análise SEO do YoastSEO.js
// ========================================


(() => {

    // ========================================
    // ELEMENTOS
    // ========================================

    const seoTituloInput =
        document.getElementById("titulo");

    const seoContadorTitulo =
        document.getElementById("contadorTitulo");

    const seoFraseChaveInput =
        document.getElementById("frase_chave");

    const seoSlugInput =
        document.getElementById("slug");

    const seoMetaDescricaoInput =
        document.getElementById("meta_descricao");

    const seoContadorMeta =
        document.getElementById("contadorMeta");


    // ========================================
    // ANÁLISE SEO
    // ========================================

    const configuracaoResultadosSEO = {

        introductionKeyword: {
            grupo: "frase_chave"
        },

        keyphraseLength: {
            grupo: "frase_chave"
        },

        keyphraseDensity: {
            grupo: "frase_chave"
        },

        subheadingsKeyword: {
            grupo: "frase_chave"
        },

        keyphraseInSEOTitle: {
            grupo: "titulo"
        },

        slugKeyword: {
            grupo: "slug"
        },

        metaDescriptionKeyword: {
            grupo: "meta_descricao"
        },

        metaDescriptionLength: {
            grupo: "meta_descricao"
        },

        textLength: {
            grupo: "geral"
        },

        internalLinks: {
            grupo: "geral"
        },

        externalLinks: {
            grupo: "geral"
        },

        textCompetingLinks: {
            grupo: "geral"
        },

        images: {
            grupo: "geral"
        },

        imageKeyphrase: {
            grupo: "geral"
        },

        singleH1: {
            grupo: "geral"
        },

        functionWordsInKeyphrase: {
            grupo: "geral"
        }

    };


    let analiseSEOAtual = null;


    // ========================================
    // CLASSIFICAÇÃO
    // ========================================

    function classificarResultado(
        resultado
    ) {

        const score =
            resultado?.score ?? 0;

        if (score >= 8) {

            return "positivo";

        }

        if (score >= 4) {

            return "atencao";

        }

        return "problema";

    }


    // ========================================
    // ÍCONE
    // ========================================

    function obterIconeResultado(
        classificacao
    ) {

        if (
            classificacao ===
            "positivo"
        ) {

            return "✓";

        }

        if (
            classificacao ===
            "atencao"
        ) {

            return "⚠";

        }

        return "✕";

    }


    // ========================================
    // CLASSES
    // ========================================

    function obterClassesResultado(
        classificacao
    ) {

        if (
            classificacao ===
            "positivo"
        ) {

            return {
                icone:
                    "text-emerald-600",
                texto:
                    "text-emerald-600"
            };

        }

        if (
            classificacao ===
            "atencao"
        ) {

            return {
                icone:
                    "text-amber-600",
                texto:
                    "text-amber-600"
            };

        }

        return {
            icone:
                "text-red-600",
            texto:
                "text-red-600"
        };

    }


    // ========================================
    // LIMPAR HTML DO YOAST
    // ========================================

    function limparTextoYoast(
        texto
    ) {

        if (!texto) {

            return "";

        }

        const elemento =
            document.createElement(
                "div"
            );

        elemento.innerHTML =
            texto;

        return (
            elemento.textContent ||
            elemento.innerText ||
            ""
        ).trim();

    }


    // ========================================
    // CRIAR RESULTADO
    // ========================================

    function criarResultadoSEO(
        resultado
    ) {

        const classificacao =
            classificarResultado(
                resultado
            );

        const classes =
            obterClassesResultado(
                classificacao
            );

        const container =
            document.createElement(
                "div"
            );

        container.className =
            "mt-2";

        const linha =
            document.createElement(
                "div"
            );

        linha.className =
            "flex items-start gap-2";

        const icone =
            document.createElement(
                "span"
            );

        icone.className =
            `font-bold ${classes.icone}`;

        icone.textContent =
            obterIconeResultado(
                classificacao
            );

        const texto =
            document.createElement(
                "div"
            );

        texto.className =
            `text-sm ${classes.texto}`;

        texto.textContent =
            limparTextoYoast(
                resultado.text
            );

        linha.appendChild(
            icone
        );

        linha.appendChild(
            texto
        );

        container.appendChild(
            linha
        );

        return container;

    }


    // ========================================
    // CRIAR CONTAINER DE RESULTADOS
    // ========================================

    function criarContainerResultados() {

        const container =
            document.createElement(
                "div"
            );

        container.className =
            "mt-3 space-y-2";

        return container;

    }


    // ========================================
    // CRIAR CARD DA ANÁLISE GERAL
    // ========================================

    function criarCardAnaliseGeral() {

        const card =
            document.createElement(
                "div"
            );

        card.className =
            "mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-colors duration-200 dark:border-gray-800 dark:bg-gray-900";

        return card;

    }


    // ========================================
    // LIMPAR ANÁLISE ANTERIOR
    // ========================================

    function limparAnaliseSEO() {

        document
            .querySelectorAll(
                ".seo-analise-container, .seo-analise-card"
            )
            .forEach(
                elemento => {
                    elemento.remove();
                }
            );

        analiseSEOAtual =
            null;

    }


    // ========================================
    // EXIBIR ANÁLISE SEO
    // ========================================

    function exibirAnaliseSEO(
        analiseSEO
    ) {

        limparAnaliseSEO();

        if (
            !analiseSEO ||
            !analiseSEO.sucesso ||
            !Array.isArray(
                analiseSEO.resultados
            )
        ) {

            return;

        }

        analiseSEOAtual =
            analiseSEO;

        const resultados =
            analiseSEO.resultados.filter(
                resultado =>
                    resultado._identifier !==
                    "titleWidth"
            );

        const grupos = {

            titulo: [],

            frase_chave: [],

            slug: [],

            meta_descricao: [],

            geral: []

        };


        resultados.forEach(
            resultado => {

                const configuracao =
                    configuracaoResultadosSEO[
                        resultado._identifier
                    ];

                if (!configuracao) {

                    return;

                }

                const grupo =
                    configuracao.grupo;

                grupos[grupo].push(
                    resultado
                );

            }
        );


        // ========================================
        // TÍTULO
        // ========================================

        if (
            grupos.titulo.length &&
            seoTituloInput
        ) {

            const container =
                criarContainerResultados();

            grupos.titulo.forEach(
                resultado => {

                    container.appendChild(
                        criarResultadoSEO(
                            resultado
                        )
                    );

                }
            );

            seoTituloInput.parentElement
                ?.appendChild(
                    container
                );

        }


        // ========================================
        // FRASE-CHAVE
        // ========================================

        if (
            grupos.frase_chave.length &&
            seoFraseChaveInput
        ) {

            const container =
                criarContainerResultados();

            grupos.frase_chave.forEach(
                resultado => {

                    container.appendChild(
                        criarResultadoSEO(
                            resultado
                        )
                    );

                }
            );

            seoFraseChaveInput.parentElement
                ?.appendChild(
                    container
                );

        }


        // ========================================
        // SLUG
        // ========================================

        if (
            grupos.slug.length &&
            seoSlugInput
        ) {

            const container =
                criarContainerResultados();

            grupos.slug.forEach(
                resultado => {

                    container.appendChild(
                        criarResultadoSEO(
                            resultado
                        )
                    );

                }
            );

            seoSlugInput.parentElement
                ?.appendChild(
                    container
                );

        }


        // ========================================
        // META DESCRIÇÃO
        // ========================================

        if (
            grupos.meta_descricao.length &&
            seoMetaDescricaoInput
        ) {

            const container =
                criarContainerResultados();

            grupos.meta_descricao.forEach(
                resultado => {

                    container.appendChild(
                        criarResultadoSEO(
                            resultado
                        )
                    );

                }
            );

            seoMetaDescricaoInput.parentElement
                ?.appendChild(
                    container
                );

        }


        // ========================================
        // GERAL
        // ========================================

        if (
            grupos.geral.length
        ) {

            const card =
                criarCardAnaliseGeral();

            card.classList.add(
                "seo-analise-card"
            );

            const titulo =
                document.createElement(
                    "div"
                );

            titulo.className =
                "text-lg font-bold";

            titulo.textContent =
                "Análise geral da matéria";

            card.appendChild(
                titulo
            );

            const container =
                criarContainerResultados();

            grupos.geral.forEach(
                resultado => {

                    container.appendChild(
                        criarResultadoSEO(
                            resultado
                        )
                    );

                }
            );

            card.appendChild(
                container
            );


            // ========================================
            // RESUMO
            // ========================================

            const positivos =
                resultados.filter(
                    resultado =>
                        classificarResultado(
                            resultado
                        ) === "positivo"
                ).length;

            const atencao =
                resultados.filter(
                    resultado =>
                        classificarResultado(
                            resultado
                        ) === "atencao"
                ).length;

            const problemas =
                resultados.filter(
                    resultado =>
                        classificarResultado(
                            resultado
                        ) === "problema"
                ).length;


            const separador =
                document.createElement(
                    "div"
                );

            separador.className =
                "mt-5 border-t border-slate-200 pt-4 dark:border-gray-800";

            card.appendChild(
                separador
            );


            const resumoTitulo =
                document.createElement(
                    "div"
                );

            resumoTitulo.className =
                "text-sm font-semibold";

            resumoTitulo.textContent =
                "Resumo da análise SEO";

            card.appendChild(
                resumoTitulo
            );


            const resumoResultados =
                document.createElement(
                    "div"
                );

            resumoResultados.className =
                "mt-2 flex flex-wrap gap-4 text-sm";

            resumoResultados.innerHTML = `
                <span class="text-emerald-600">
                    ✓ ${positivos} positivos
                </span>

                <span class="text-amber-600">
                    ⚠ ${atencao} atenção
                </span>

                <span class="text-red-600">
                    ✕ ${problemas} problemas
                </span>
            `;

            card.appendChild(
                resumoResultados
            );


            const resumoFonte =
                document.createElement(
                    "div"
                );

            resumoFonte.className =
                "mt-2 text-xs text-slate-500 dark:text-gray-400";

            resumoFonte.textContent =
                "Análise realizada pelo YoastSEO.js";

            card.appendChild(
                resumoFonte
            );


            if (
                seoMetaDescricaoInput
            ) {

                seoMetaDescricaoInput.parentElement
                    ?.appendChild(
                        card
                    );

            }

        }


    }


    // ========================================
    // OBTER ANÁLISE ATUAL
    // ========================================

    function obterAnaliseSEO() {

        return analiseSEOAtual;

    }


    window.exibirAnaliseSEO = exibirAnaliseSEO;
    window.limparAnaliseSEO = limparAnaliseSEO;
    window.obterAnaliseSEO = obterAnaliseSEO;
})();

// Contadores e limites compartilhados com o servidor.
(() => {
    const { CAMPOS, contarPalavras, violacoes } = window.M1NewsLimites;
    const campos = [];
    const ids = { titulo: "contadorTitulo", meta_descricao: "contadorMeta" };
    for (const [id, regra] of Object.entries(CAMPOS)) {
        const input = document.getElementById(id);
        if (!input) continue;
        input.maxLength = regra.max;
        let contador = document.getElementById(ids[id] || "contador-" + id);
        if (!contador) {
            contador = document.createElement("p");
            contador.id = "contador-" + id;
            input.insertAdjacentElement("afterend", contador);
        }
        const descricoes = (input.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
        if (!descricoes.includes(contador.id)) descricoes.push(contador.id);
        input.setAttribute("aria-describedby", descricoes.join(" "));
        function atualizar() {
            const quantidade = input.value.length;
            const palavras = contarPalavras(input.value);
            const excedeu = quantidade > regra.max || Boolean(regra.maxPalavras && palavras > regra.maxPalavras);
            const curto = quantidade > 0 && regra.idealMin && quantidade < regra.idealMin;
            contador.textContent = (regra.maxPalavras ? palavras + " / " + regra.maxPalavras + " palavras · " : "") + quantidade + " / " + regra.max + " caracteres" +
                (excedeu ? " · Reduza o texto" : curto ? " · Ideal: 120–140" : "");
            contador.className = "text-xs font-semibold " + (excedeu
                ? "text-red-600 dark:text-red-400"
                : curto ? "text-amber-700 dark:text-amber-400"
                : quantidade ? "text-emerald-600 dark:text-emerald-400"
                : "text-gray-500 dark:text-gray-400");
            input.setAttribute("aria-invalid", String(excedeu));
        }
        input.addEventListener("input", atualizar);
        campos.push({ id, input, atualizar });
    }
    function atualizarTodos() {
        campos.forEach(c => c.atualizar());
    }
    window.atualizarContadoresSEO = atualizarTodos;
    // Mantém compatibilidade com as rotinas de limpar, gerar e regenerar existentes.
    window.atualizarContadorTitulo = atualizarTodos;
    window.atualizarContadorMeta = atualizarTodos;
    window.validarLimitesEditoriais = function () {
        atualizarTodos();
        const dados = Object.fromEntries(campos.map(c => [c.id, c.input.value]));
        const erros = violacoes(dados);
        if (!erros.length) return true;
        alert("Ajuste os campos antes de enviar:\n\n" + erros.map(e => e.mensagem).join("\n"));
        document.getElementById(erros[0].campo)?.focus();
        return false;
    };
    atualizarTodos();
})();
