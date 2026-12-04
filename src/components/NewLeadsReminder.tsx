"use client";

import { Lead, primeiroNome, tempoDesde, whatsappLink } from "@/lib/leads";
import { IconWhatsApp } from "./icons";

const MAX_CHIPS = 4;

// Lembrete em destaque no topo do funil: leads em "Novo" que ainda não receberam mensagem.
export function NewLeadsReminder({
  leads,
  now,
  mensagem,
  onOpen,
  onWhatsApp,
}: {
  leads: Lead[]; // leads em "Novo" sem contato
  now: number;
  mensagem: string;
  onOpen: (id: string) => void;
  onWhatsApp: (id: string) => void;
}) {
  if (leads.length === 0) return null;
  const ordenados = [...leads].sort((a, b) => a.entrada - b.entrada); // quem espera há mais tempo primeiro
  const maisAntigo = ordenados[0];
  const visiveis = ordenados.slice(0, MAX_CHIPS);
  const resto = ordenados.length - visiveis.length;

  return (
    <div className="px-4 pb-3 sm:px-6">
      <section
        role="status"
        className="lembrete-pulse flex flex-col gap-3 rounded-[20px] border border-accent/50 bg-accent-soft p-3 sm:flex-row sm:items-center sm:p-3.5"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center">
            <span className="lembrete-ping absolute inset-0 rounded-full bg-accent/40" />
            <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-accent text-lg">🔔</span>
          </span>
          <div className="min-w-0">
            <p className="text-[15px] leading-tight font-semibold text-ink">
              {leads.length === 1
                ? `${primeiroNome(maisAntigo.nome)} está esperando sua mensagem`
                : `${leads.length} leads novos esperando sua mensagem`}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {leads.length === 1 ? "Chegou" : "O mais antigo chegou"} {tempoDesde(maisAntigo.entrada, now)} · toque no WhatsApp pra chamar
            </p>
          </div>
        </div>

        <ul className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 sm:ml-auto sm:flex-wrap sm:justify-end sm:overflow-visible">
          {visiveis.map((l) => (
            <li key={l.id} className="flex shrink-0 items-center gap-1 rounded-full bg-surface-2 py-1 pr-1 pl-1 shadow-sm">
              <button onClick={() => onOpen(l.id)} className="flex items-center gap-2 rounded-full py-0.5 pr-1 pl-0.5 hover:underline">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--stage-novo)] text-[11px] font-semibold text-white">
                  {l.nome
                    .split(" ")
                    .slice(0, 2)
                    .map((p) => p[0])
                    .join("")}
                </span>
                <span className="text-left leading-tight">
                  <span className="block text-sm font-medium text-ink">{primeiroNome(l.nome)}</span>
                  <span className="block text-[11px] text-muted">{tempoDesde(l.entrada, now)}</span>
                </span>
              </button>
              <a
                href={whatsappLink(l, mensagem)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onWhatsApp(l.id)}
                aria-label={`Mandar mensagem para ${l.nome} no WhatsApp`}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-on-accent hover:brightness-110"
              >
                <IconWhatsApp width={18} height={18} />
              </a>
            </li>
          ))}
          {resto > 0 && (
            <li className="flex shrink-0 items-center rounded-full bg-surface-2 px-3 text-sm font-medium text-muted">+{resto}</li>
          )}
        </ul>
      </section>
    </div>
  );
}
