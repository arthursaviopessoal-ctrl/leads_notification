"use client";

import { Lead, Saude, Settings, whatsappLink } from "./leads";

// Chama a rota /api/telegram (que roda no servidor e guarda o token).
async function chamar<T = { ok: boolean; erro?: string }>(body: object): Promise<T & { ok: boolean; erro?: string }> {
  try {
    const res = await fetch("/api/telegram", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return await res.json();
  } catch {
    return { ok: false, erro: "Não consegui falar com o servidor do painel." } as T & { ok: boolean; erro?: string };
  }
}

export type TelegramStatus = { configurado: boolean; bot?: { usuario?: string; nome?: string } | null; chatPadrao?: boolean };
export type TelegramChat = { id: string; nome: string; tipo: string };

export const telegramStatus = () => chamar<TelegramStatus>({ acao: "status" });
export const telegramChats = () => chamar<{ chats?: TelegramChat[] }>({ acao: "chats" });
export const telegramVerificar = () => chamar<{ saude?: Saude }>({ acao: "verificar" });
export const telegramSalvar = (chatId: string, ativo: boolean) =>
  chamar<{ config?: Pick<Settings, "telegramChatId" | "telegramAtivo"> }>({ acao: "salvar", chatId, ativo });
export const telegramTeste = (chatId: string) => chamar({ acao: "teste", chatId });

export const telegramNovoLead = (lead: Lead, chatId: string, mensagem: string) =>
  chamar({
    acao: "lead",
    chatId,
    lead: {
      nome: lead.nome,
      telefone: lead.telefone,
      investimento: lead.investimento,
      imovel: lead.imovel,
      origem: lead.origem,
      whatsappUrl: whatsappLink(lead, mensagem),
    },
  });
