const Database = require("better-sqlite3");
const path = require("path");

const db = new Database(path.join(__dirname, "..", "data", "bot.db"));

db.pragma("journal_mode = WAL");

// Criação das tabelas
db.exec(`
CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    numero TEXT UNIQUE NOT NULL,
    nome TEXT,
    criado_em TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS mensagens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL,
    remetente TEXT NOT NULL,
    texto TEXT NOT NULL,
    criado_em TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS memorias (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL,
    chave TEXT NOT NULL,
    valor TEXT NOT NULL,
    atualizado_em TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    UNIQUE(usuario_id, chave)
);
`);

// Busca ou cria um usuário pelo número
function obterOuCriarUsuario(numero) {
    let usuario = db.prepare("SELECT * FROM usuarios WHERE numero = ?").get(numero);
    if (!usuario) {
        const info = db.prepare("INSERT INTO usuarios (numero) VALUES (?)").run(numero);
        usuario = db.prepare("SELECT * FROM usuarios WHERE id = ?").get(info.lastInsertRowid);
    }
    return usuario;
}

// Salva uma mensagem no histórico
function salvarMensagem(usuarioId, remetente, texto) {
    db.prepare("INSERT INTO mensagens (usuario_id, remetente, texto) VALUES (?, ?, ?)")
        .run(usuarioId, remetente, texto);
}

// Salva ou atualiza uma memória (chave/valor)
function salvarMemoria(usuarioId, chave, valor) {
    db.prepare(`
        INSERT INTO memorias (usuario_id, chave, valor, atualizado_em)
        VALUES (?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(usuario_id, chave)
        DO UPDATE SET valor = excluded.valor, atualizado_em = CURRENT_TIMESTAMP
    `).run(usuarioId, chave, valor);
}

// Busca todas as memórias de um usuário
function obterMemorias(usuarioId) {
    return db.prepare("SELECT chave, valor FROM memorias WHERE usuario_id = ?").all(usuarioId);
}

// Busca memórias relevantes: sempre inclui "âncoras" (nome) + memórias
// cuja chave ou valor tenha relação com palavras da mensagem atual
function obterMemoriasRelevantes(usuarioId, mensagem) {
    const todasMemorias = db.prepare(
        "SELECT chave, valor FROM memorias WHERE usuario_id = ?"
    ).all(usuarioId);

    const ancoras = ["nome"];
    const palavrasMensagem = mensagem
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, "")
        .split(/\s+/)
        .filter(p => p.length > 2);

    return todasMemorias.filter(m => {
        if (ancoras.includes(m.chave)) return true;

        const textoMemoria = `${m.chave} ${m.valor}`.toLowerCase();
        return palavrasMensagem.some(p => textoMemoria.includes(p));
    });
}

// Busca as últimas N mensagens de um usuário
function obterUltimasMensagens(usuarioId, limite = 10) {
    return db.prepare(`
        SELECT remetente, texto, criado_em FROM mensagens
        WHERE usuario_id = ?
        ORDER BY id DESC LIMIT ?
    `).all(usuarioId, limite).reverse();
}

module.exports = {
    obterOuCriarUsuario,
    salvarMensagem,
    salvarMemoria,
    obterMemorias,
    obterMemoriasRelevantes,
    obterUltimasMensagens
};
