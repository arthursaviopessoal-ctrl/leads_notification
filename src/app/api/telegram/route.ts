// Ponte entre o painel e o bot do Telegram.
// Roda no servidor (hoje: o `npm run dev` no seu Mac; depois: a Vercel),
// então o token do bot nunca chega no navegador.
//
// Configuração: arquivo .env.local na raiz do projeto
//   TELEGRAM_BOT_TOKEN=123456:ABC...   (obrigatório, vem do @BotFather)
//   TELEGRAM_CHAT_ID=123456789         (usado pelos leads que chegam do Meta)

import { conferirChat, verificar } from "@/lib/server/saude";
import { store } from "@/lib/server/store";
import { enviarLead, enviarTeste, explicar, LeadTelegram, resolverChat, telegram, telegramToken } from "@/lib/server/telegram";

type Body =
  | { acao: "status" }
  | { acao: "chats" }
  | { acao: "verificar" }
  | { acao: "salvar"; chatId: string; ativo: boolean }
  | { acao: "teste"; chatId?: string }
  | { acao: "lead"; chatId?: string; lead: LeadTelegram };

function erro(msg: string, status = 400) {
  return Response.json({ ok: false, erro: msg }, { status });
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return erro("Requisição inválida.");
  }

  const temToken = Boolean(telegramToken());

  // Conferência silenciosa, feita quando o painel abre
  if (body.acao === "verificar") {
    try {
      return Response.json({ ok: true, saude: await verificar() });
    } catch (e) {
      console.error("[verificar]", e);
      return erro("Não consegui fazer a verificação.", 500);
    }
  }

  if (body.acao === "status") {
    if (!temToken) return Response.json({ ok: true, configurado: false });
    const me = await telegram("getMe");
    const bot = me.ok ? (me.result as { username?: string; first_name?: string }) : null;
    return Response.json({
      ok: true,
      configurado: me.ok,
      bot: bot ? { usuario: bot.username, nome: bot.first_name } : null,
      chatPadrao: Boolean(resolverChat()),
      erro: me.ok ? undefined : explicar(me.description),
    });
  }

  if (!temToken) return erro("Falta o TELEGRAM_BOT_TOKEN no arquivo .env.local.", 503);

  // Lista as conversas recentes com o bot, pra descobrir o chat id
  if (body.acao === "chats") {
    const up = await telegram("getUpdates", { limit: 50, allowed_updates: ["message", "my_chat_member"] });
    if (!up.ok) return erro(explicar(up.description), 502);
    type Chat = { id: number; type: string; title?: string; first_name?: string; last_name?: string; username?: string };
    const vistos = new Map<number, { id: string; nome: string; tipo: string }>();
    for (const u of (up.result as Array<Record<string, { chat?: Chat }>>) ?? []) {
      const chat = u.message?.chat ?? u.my_chat_member?.chat;
      if (!chat) continue;
      const nome = chat.title ?? ([chat.first_name, chat.last_name].filter(Boolean).join(" ") || chat.username || String(chat.id));
      vistos.set(chat.id, { id: String(chat.id), nome, tipo: chat.type === "private" ? "conversa" : "grupo" });
    }
    return Response.json({ ok: true, chats: [...vistos.values()] });
  }

  const chatId = resolverChat(body.chatId);
  if (!chatId) return erro("Informe o chat id nas Configurações (ou TELEGRAM_CHAT_ID no .env.local).");

  // Único jeito de trocar o destino dos avisos: só grava se o bot conseguir escrever lá
  if (body.acao === "salvar") {
    if (!body.chatId?.trim()) return erro("Escolha quem recebe os avisos.");
    const r = await conferirChat(chatId);
    if (!r.ok) return erro(`Nada foi alterado. ${r.erro}`, 502);
    const config = { telegramChatId: r.chatId, telegramAtivo: Boolean(body.ativo) };
    try {
      await store().salvarTelegram(config);
    } catch (e) {
      console.error("[telegram]", e);
      return erro("Não consegui salvar. Tente de novo.", 500);
    }
    return Response.json({ ok: true, config });
  }

  if (body.acao === "teste") {
    const r = await enviarTeste(chatId);
    return r.ok ? Response.json({ ok: true }) : erro(explicar(r.description), 502);
  }

  if (body.acao === "lead") {
    const l = body.lead;
    if (!l?.nome || !l?.telefone) return erro("Dados do lead incompletos.");
    const r = await enviarLead(l, chatId);
    return r.ok ? Response.json({ ok: true }) : erro(explicar(r.description), 502);
  }

  return erro("Ação desconhecida.");
}
