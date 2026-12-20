// Envio pro Telegram. Só roda no servidor: o token nunca chega no navegador.
// Usado pela rota /api/telegram (botões do painel) e pela rota /api/meta (lead real).

export type LeadTelegram = {
  nome: string;
  telefone: string;
  investimento: string;
  imovel: string;
  origem?: string;
  whatsappUrl?: string;
};

const API = "https://api.telegram.org";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function telegramToken() {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() || "";
}

export function resolverChat(chatId?: string) {
  const id = (chatId?.trim() || process.env.TELEGRAM_CHAT_ID?.trim() || "").replace(/\s/g, "");
  return /^-?\d{3,20}$/.test(id) ? id : null;
}

type Resposta = {
  ok: boolean;
  result?: unknown;
  description?: string;
  parameters?: { migrate_to_chat_id?: number };
  migradoPara?: string; // o grupo mudou de ID e a chamada foi refeita no novo
};

// Quando um grupo vira supergrupo, o Telegram troca o ID dele e recusa o antigo,
// mas informa o novo na resposta: reenvia uma vez pra lá em vez de perder o aviso.
export async function telegram(metodo: string, payload?: object): Promise<Resposta> {
  const r = await chamar(metodo, payload);
  const novoId = r.parameters?.migrate_to_chat_id;
  if (r.ok || !novoId) return r;
  const migradoPara = String(novoId);
  console.warn(`[telegram] o grupo mudou de ID para ${migradoPara}`);
  return { ...(await chamar(metodo, { ...payload, chat_id: migradoPara })), migradoPara };
}

async function chamar(metodo: string, payload?: object) {
  const res = await fetch(`${API}/bot${telegramToken()}/${metodo}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload ?? {}),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({ ok: false, description: `HTTP ${res.status}` }));
  return data as Resposta;
}

// Traduz os erros mais comuns do Telegram pra algo que dá pra resolver
export function explicar(desc?: string) {
  if (!desc) return "O Telegram não respondeu.";
  if (/unauthorized/i.test(desc)) return "Token inválido. Confira o TELEGRAM_BOT_TOKEN no .env.local.";
  if (/chat not found/i.test(desc)) return "Chat não encontrado. A pessoa precisa abrir o bot e tocar em Iniciar.";
  if (/bot was blocked/i.test(desc)) return "O bot foi bloqueado nesse chat.";
  return `Telegram: ${desc}`;
}

export async function enviarTeste(chatId: string) {
  return telegram("sendMessage", {
    chat_id: chatId,
    parse_mode: "HTML",
    text: "✅ <b>Tudo certo!</b>\nO painel de leads vai avisar aqui quando chegar lead novo.",
  });
}

export async function enviarLead(l: LeadTelegram, chatId: string) {
  const linhas = [
    `🔔 <b>Lead novo: ${esc(l.nome)}</b>`,
    "",
    `💰 ${esc(l.investimento || "—")}`,
    `🏠 ${esc(l.imovel || "—")}`,
    `📞 ${esc(l.telefone)}`,
    l.origem ? `📣 <i>${esc(l.origem)}</i>` : "",
  ].filter((x, i) => x !== "" || i === 1);

  // Só aceita link do WhatsApp no botão (evita usar o bot pra mandar qualquer link)
  const wa = l.whatsappUrl && /^https:\/\/wa\.me\/\d+/.test(l.whatsappUrl) ? l.whatsappUrl : null;

  return telegram("sendMessage", {
    chat_id: chatId,
    parse_mode: "HTML",
    text: linhas.join("\n"),
    ...(wa ? { reply_markup: { inline_keyboard: [[{ text: "💬 Chamar no WhatsApp", url: wa }]] } } : {}),
  });
}
