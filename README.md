# WhatsApp AI Bot

Bot pessoal de WhatsApp com IA local (Ollama) e memória por usuário, rodando em Lubuntu.

## O que ele faz

- Conecta ao WhatsApp via QR Code (Baileys)
- Responde apenas mensagens privadas (ignora grupos)
- Gera respostas usando um modelo de IA local via Ollama
- Guarda histórico de conversa e memórias (fatos sobre cada pessoa) em SQLite
- Usa "contexto inteligente": em vez de mandar todas as memórias pra IA,
  filtra apenas as relevantes para a mensagem atual
- Extrai memórias automaticamente das conversas (nome, hobbies, etc)

## Estrutura

```
whatsapp-ai-bot/
├── auth/                        # sessão do WhatsApp (gerada automaticamente)
├── data/                        # banco SQLite (gerado automaticamente)
├── src/
│   ├── index.js                 # ponto de entrada — conecta WhatsApp e orquestra tudo
│   ├── db.js                    # todas as funções de banco de dados
│   └── ia.js                    # geração de resposta + extração de memórias via Ollama
├── package.json
├── whatsapp-bot.service.example # modelo de serviço systemd para rodar 24/7
└── README.md
```

## Instalação do zero

```bash
# 1. Dependências do sistema
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git sqlite3

# 2. Node.js 22
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# 3. Extrair este projeto e instalar dependências do Node
cd whatsapp-ai-bot
npm install

# 4. Instalar e configurar o Ollama
curl -fsSL https://ollama.com/install.sh | sh
ollama pull llama3.2
# se o hardware for fraco (pouca RAM), use um modelo mais leve:
# ollama pull llama3.2:1b
# ollama pull qwen2.5:0.5b
# e troque "llama3.2" pelo nome do modelo escolhido em src/ia.js (nas duas ocorrências)

# 5. Rodar o bot pela primeira vez
node src/index.js
```

Escaneie o QR Code que aparecer no terminal com o WhatsApp
(Configurações > Aparelhos conectados > Conectar um aparelho).

## Testando

Mande uma mensagem privada para o número conectado. O bot deve responder
usando a IA e, se a mensagem tiver algum fato relevante (ex: "meu nome é
Lucas"), ele salva isso automaticamente na memória.

Para conferir o banco de dados:

```bash
sqlite3 data/bot.db "SELECT * FROM usuarios;"
sqlite3 data/bot.db "SELECT * FROM mensagens;"
sqlite3 data/bot.db "SELECT * FROM memorias;"
```

## Rodando 24/7 (systemd)

Veja `whatsapp-bot.service.example` — tem o passo a passo completo dentro
do próprio arquivo, como comentário.

## Acesso remoto (Tailscale)

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
tailscale status   # mostra o IP 100.x.x.x da máquina
```

Com SSH ativo (`sudo apt install -y openssh-server`), dá pra acessar de
qualquer lugar com `ssh usuario@100.x.x.x`, desde que o outro dispositivo
também esteja na mesma tailnet.

## Problemas comuns

**"❌ WhatsApp desconectado" e QR não aparece mais:**
A sessão foi invalidada. Apague e recrie a pasta de sessão:
```bash
rm -rf auth
mkdir auth
node src/index.js
```

**Ollama muito pesado / travando o PC:**
Troque para um modelo menor (`qwen2.5:0.5b` ou `llama3.2:1b`) e atualize
o nome do modelo em `src/ia.js`.

**Erro "Too few parameter values were provided":**
Alguma query do SQLite está recebendo menos parâmetros do que o número de
`?` na query — confira `src/db.js` linha por linha contra este projeto.

## Próximas ideias (não implementadas ainda)

- Resumo automático de conversas muito longas, em vez de mandar as
  últimas N mensagens sempre
- Painel web simples para visualizar/editar memórias de cada usuário
- Migração opcional para VM na nuvem (Google Cloud) se quiser rodar
  fora do Lubuntu
