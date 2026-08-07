const makeWASocket = require("@whiskeysockets/baileys").default;
const {
    useMultiFileAuthState,
    DisconnectReason
} = require("@whiskeysockets/baileys");
const pino = require("pino");
const qrcode = require("qrcode");
const db = require("./db");
const { gerarResposta, extrairMemorias } = require("./ia");

async function iniciarBot() {
    const { state, saveCreds } = await useMultiFileAuthState("./auth");

    const sock = makeWASocket({
        auth: state,
        logger: pino({ level: "silent" }),
        printQRInTerminal: false
    });

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            console.log("\n📱 Escaneie este QR Code com o WhatsApp:\n");
            console.log(await qrcode.toString(qr, {
                type: "terminal",
                small: true
            }));
        }

        if (connection === "open") {
            console.log("\n✅ WhatsApp conectado!");
            console.log("🤖 Bot está online.");
        }

        if (connection === "close") {
            const erro = lastDisconnect?.error;
            const codigo = erro?.output?.statusCode;

            if (codigo !== DisconnectReason.loggedOut) {
                console.log("🔄 Conexão perdida. Tentando reconectar...");
                setTimeout(() => iniciarBot(), 3000);
            } else {
                console.log("❌ WhatsApp desconectado.");
            }
        }
    });

    sock.ev.on("messages.upsert", async ({ messages }) => {
        const msg = messages[0];
        if (!msg.message || msg.key.fromMe) return;

        const jid = msg.key.remoteJid;

        // Ignora mensagens de grupo — só responde no privado
        if (jid.endsWith("@g.us")) return;

        const texto =
            msg.message.conversation ||
            msg.message.extendedTextMessage?.text ||
            "";

        if (!texto) return;

        console.log(`📩 ${jid}: ${texto}`);

        // Busca ou cria o usuário no banco
        const usuario = db.obterOuCriarUsuario(jid);

        // Salva a mensagem recebida no histórico
        db.salvarMensagem(usuario.id, "usuario", texto);

        try {
            // Busca memórias relevantes (contexto inteligente) e histórico recente
            const memorias = db.obterMemoriasRelevantes(usuario.id, texto);
            const historico = db.obterUltimasMensagens(usuario.id, 10);

            console.log("🧠 Gerando resposta com IA...");

            // Gera a resposta usando o Ollama
            const resposta = await gerarResposta(texto, memorias, historico);

            await sock.sendMessage(jid, { text: resposta });

            // Salva a resposta do bot no histórico
            db.salvarMensagem(usuario.id, "bot", resposta);

            console.log(`✅ Respondido: ${resposta}`);

            // Extrai e salva memórias relevantes da mensagem do usuário
            const fatos = await extrairMemorias(texto);
            for (const fato of fatos) {
                if (fato.chave && fato.valor) {
                    db.salvarMemoria(usuario.id, fato.chave, fato.valor);
                    console.log(`🧠 Memória salva: ${fato.chave} = ${fato.valor}`);
                }
            }
        } catch (erro) {
            console.error("❌ Erro completo:", erro);

            const respostaErro = "🤖 Desculpa, tive um problema pra pensar na resposta agora. Tenta de novo?";
            await sock.sendMessage(jid, { text: respostaErro });
        }
    });
}

iniciarBot();
