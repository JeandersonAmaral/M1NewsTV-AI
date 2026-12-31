// Dados fictícios usados exclusivamente no modo TESTE (envio bloqueado).
const categoriasDeTeste = [
    {id:1,name:"Maricá",parent:0}, {id:2,name:"Trânsito",parent:0},
    {id:3,name:"Arte e Cultura",parent:0}, {id:4,name:"Cinema",parent:3},
    {id:5,name:"Codemar",parent:0}, {id:6,name:"FaceNews",parent:0},
    {id:7,name:"Geral",parent:0}, {id:8,name:"Política",parent:0}
];

function ordenarCategorias(categorias) {
    const ids = new Set(categorias.map(c => c.id));
    const filhos = new Map();
    for (const cat of categorias) {
        const pai = ids.has(cat.parent) && cat.parent !== cat.id ? cat.parent : 0;
        if (!filhos.has(pai)) filhos.set(pai, []);
        filhos.get(pai).push(cat);
    }
    const resultado = [], visitados = new Set();
    function visitar(cat, nivel) {
        if (visitados.has(cat.id)) return;
        visitados.add(cat.id);
        resultado.push({...cat,nivel});
        for (const filho of filhos.get(cat.id) || []) visitar(filho,nivel+1);
    }
    for (const cat of filhos.get(0) || []) visitar(cat,0);
    for (const cat of categorias) visitar(cat,0);
    return resultado;
}

function renderizarCategorias(categorias = []) {
    const container = document.getElementById("categorias");
    if (!container) return;
    container.replaceChildren();
    document.getElementById("categoriaPrimaria").value = "";
    for (const cat of ordenarCategorias(categorias)) {
        const label = document.createElement("label");
        label.className = "flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50 dark:text-white dark:hover:bg-slate-800";
        if (cat.nivel) label.style.paddingLeft = Math.min(cat.nivel, 4) * 16 + 8 + "px";
        const input = document.createElement("input");
        input.type = "checkbox";
        input.value = cat.name;
        input.dataset.categoriaId = String(cat.id);
        input.dataset.categoriaPai = String(cat.parent || 0);
        input.addEventListener("change", atualizarCategoriaPrimaria);
        input.className = "h-4 w-4 rounded border-slate-300";
        const span = document.createElement("span");
        span.textContent = cat.name;
        label.append(input, span);
        container.append(label);
    }
    atualizarCategoriaPrimaria();
}
function marcarCategorias(categoriasIA) {
    const itens = [...document.querySelectorAll('#categorias input[type="checkbox"]')];
    const porId = new Map(itens.map(item => [item.dataset.categoriaId,item]));
    itens.forEach(item => { item.checked = categoriasIA.includes(item.value); });
    for (const item of itens.filter(i => i.checked)) {
        const visitados = new Set([item.dataset.categoriaId]);
        let pai = porId.get(item.dataset.categoriaPai);
        while (pai && !visitados.has(pai.dataset.categoriaId)) {
            visitados.add(pai.dataset.categoriaId);
            pai.checked = true;
            pai = porId.get(pai.dataset.categoriaPai);
        }
    }
    atualizarCategoriaPrimaria();
}

function atualizarCategoriaPrimaria() {
    const select = document.getElementById("categoriaPrimaria");
    const anteriores = Number(select.dataset.quantidade || 0);
    const anterior = select.value;
    const marcadas = [...document.querySelectorAll('#categorias input[type="checkbox"]:checked')];
    select.replaceChildren(new Option(marcadas.length ? "Escolha a categoria primária" : "Selecione as categorias acima", ""));
    for (const item of marcadas) select.add(new Option(item.value, item.dataset.categoriaId));
    select.disabled = marcadas.length === 0;
    if (marcadas.length === 1) select.value = marcadas[0].dataset.categoriaId;
    else if (anteriores > 1 && marcadas.some(item => item.dataset.categoriaId === anterior)) select.value = anterior;
    else select.value = "";
    select.dataset.quantidade = String(marcadas.length);
}
