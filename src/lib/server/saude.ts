// Verificação silenciosa: confere se os avisos vão chegar, sem mandar mensagem.
// Roda sozinha uma vez por dia (vercel.json → /api/verificar) e sempre que o painel abre.

import type { Saude } from "@/lib/leads";
import { configEfetiva, store } from "./store";
import { explicar, resolverChat, telegram, telegramToken } from "./telegram";

// Confere se o bot consegue escrever no chat. "Digitando…" não notifica ninguém
// e falha nos mesmos casos em que um aviso de lead falharia.
export async function conferirChat(id: string): Promise<{ ok: true; chatId: string; nome?: string } | { ok: false; erro: string }> {
  if (!telegramToken()) return { ok: false, erro: "Falta o TELEGRAM_BOT_TOKEN no servidor." };
  try {
    const r = await telegram("sendChatAction", { chat_id: id, action: "typing" });
    if (!r.ok) return { ok: false, erro: explicar(r.description) };
    const chatId = r.migradoPara ?? id;
    const info = await telegram("getChat", { chat_id: chatId });
    const chat = info.result as { title?: string; first_name?: string } | undefined;
    return { ok: true, chatId, nome: chat?.title ?? chat?.first_name };
  } catch {
    return { ok: false, erro: "O Telegram não respondeu." };
  }
}

export async function verificar(automatica = false): Promise<Saude> {
  const problemas: string[] = [];
  let grupo: string | undefined;
  const { salva, cfg } = await configEfetiva(); // se o banco estiver fora, estoura aqui

  if (salva && !cfg.telegramAtivo) {
    problemas.push("O aviso de lead novo no Telegram está desligado.");
  } else {
    const chatId = resolverChat(salva ? cfg.telegramChatId : undefined);
    if (!chatId) problemas.push("Nenhum grupo do Telegram foi escolhido para receber os avisos.");
    else {
      const r = await conferirChat(chatId);
      if (!r.ok) problemas.push(`Os avisos no Telegram não estão chegando. ${r.erro}`);
      else {
        grupo = r.nome;
        // O grupo mudou de ID: guarda o novo
        if (salva && r.chatId !== chatId) await store().salvarTelegram({ telegramChatId: r.chatId });
      }
    }
  }
  if (process.env.NODE_ENV === "production" && !process.env.MAKE_API_KEY?.trim()) {
    problemas.push("Falta a MAKE_API_KEY na Vercel: os leads do Make estão sendo recusados.");
  }

  const anterior = await store().lerSaude();
  const em = Date.now();
  const saude: Saude = { em, ok: !problemas.length, problemas, grupo, automaticaEm: automatica ? em : anterior?.automaticaEm };
  await store().salvarSaude(saude);
  return saude;
}
