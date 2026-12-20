// Caminho comum de todo lead que chega de fora (Meta direto ou Make):
// converte, guarda com a tarefa de resposta e avisa no Telegram.

import { whatsappLink } from "@/lib/leads";
import { converterLeadMeta, LeadMeta } from "./meta";
import { configEfetiva, receberLead, store } from "./store";
import { enviarLead, explicar, resolverChat, telegramToken } from "./telegram";

export type Recebido = { lead: string; novo: boolean; telegram?: string };

export async function processarLead(meta: LeadMeta): Promise<Recebido> {
  // Telegram: segue o "Avisar quando chegar lead novo" das Configurações.
  // Se as Configurações ainda não foram salvas no servidor, usa o TELEGRAM_CHAT_ID.
  const { salva, cfg } = await configEfetiva();
  const chatId = salva ? (cfg.telegramAtivo ? resolverChat(cfg.telegramChatId) : null) : resolverChat();

  const lead = converterLeadMeta(meta, cfg);
  const novo = await receberLead(lead);
  if (!novo) return { lead: lead.id, novo };
  if (!telegramToken() || !chatId) return { lead: lead.id, novo, telegram: "desligado ou não configurado" };

  // O lead já está salvo: se o Telegram falhar, não derruba o recebimento
  try {
    const t = await enviarLead({ ...lead, whatsappUrl: whatsappLink(lead, cfg.mensagemWhatsApp) }, chatId);
    if (t.ok && t.migradoPara && salva) await store().salvarTelegram({ telegramChatId: t.migradoPara });
    return { lead: lead.id, novo, telegram: t.ok ? "enviado" : explicar(t.description) };
  } catch (e) {
    console.error(`[telegram] lead ${lead.id}:`, e);
    return { lead: lead.id, novo, telegram: "falhou" };
  }
}
