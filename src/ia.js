async function gerarResposta(mensagemUsuario, memorias, historico) {
    const contextoMemorias = memorias
        .map(m => `${m.chave}: ${m.valor}`)
        .join("\n") || "Nenhuma informação ainda.";

    const contextoHistorico = historico
        .map(h => `${h.remetente === "usuario" ? "Usuário" : "Bot"}: ${h.texto}`)
        .join("\n");

    const prompt = `Você é um assistente pessoal via WhatsApp. Seja natural, direto e amigável.

O que você sabe sobre essa pessoa:
${contextoMemorias}

Conversa recente:
${contextoHistorico}

Responda a última mensagem do usuário de forma natural.`;

    const resposta = await fetch("http://localhost:11434/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            model: "llama3.2",
            prompt: prompt,
            stream: false
        })
    });

    const dados = await resposta.json();
    return dados.response.trim();
}

async function extrairMemorias(mensagemUsuario) {
    const prompt = `Analise a mensagem abaixo e extraia fatos relevantes e permanentes sobre a pessoa (nome, profissão, hobbies, preferências, localização, etc).

Mensagem: "${mensagemUsuario}"

Responda APENAS com um JSON no formato abaixo, sem texto adicional. Se não houver nenhum fato relevante, responda com um array vazio.

Formato:
[{"chave": "nome", "valor": "João"}, {"chave": "hobby", "valor": "jogos"}]

JSON:`;

    const resposta = await fetch("http://localhost:11434/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            model: "llama3.2",
            prompt: prompt,
            stream: false
        })
    });

    const dados = await resposta.json();

    try {
        const textoLimpo = dados.response
            .replace(/```json|```/g, "")
            .trim();
        const fatos = JSON.parse(textoLimpo);
        return Array.isArray(fatos) ? fatos : [];
    } catch {
        return [];
    }
}

module.exports = { gerarResposta, extrairMemorias };
