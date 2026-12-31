(function (root, factory) {
    const api = factory();
    if (typeof module === "object" && module.exports) module.exports = api;
    else root.M1NewsAgendamento = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
    // O campo da redação usa sempre Brasília (UTC-3), independentemente
    // do fuso do navegador ou do servidor Render.
    const FUSO_BRASILIA = 3 * 60 * 60 * 1000;
    // O WordPress pode publicar imediatamente se faltarem menos de 60s.
    // Usamos dois minutos para dar margem à requisição de rede.
    const ANTECEDENCIA_MINIMA = 2 * 60 * 1000;

    function paraHorarioBrasilia(timestamp) {
        return new Date(timestamp - FUSO_BRASILIA).toISOString().slice(0, 16);
    }

    function minimo(now = Date.now()) {
        return paraHorarioBrasilia(Math.ceil((now + ANTECEDENCIA_MINIMA) / 60000) * 60000);
    }

    function validar(valor, now = Date.now()) {
        if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor)) {
            throw new Error("Informe a data e a hora do agendamento.");
        }
        const ano = Number(valor.slice(0, 4));
        const timestamp = Date.parse(valor + ":00-03:00");
        if (ano < 1000 || !Number.isFinite(timestamp) || paraHorarioBrasilia(timestamp) !== valor) {
            throw new Error("Informe uma data e hora válidas para o agendamento.");
        }
        if (timestamp - now < ANTECEDENCIA_MINIMA) {
            throw new Error("Escolha uma data e hora com pelo menos 2 minutos de antecedência.");
        }
        return {
            timestamp,
            date_gmt: new Date(timestamp).toISOString().slice(0, 19)
        };
    }

    function formatar(valor) {
        const [data, hora] = valor.split("T");
        return data.split("-").reverse().join("/") + " às " + hora + " (horário de Brasília)";
    }

    return { validar, minimo, formatar };
});
