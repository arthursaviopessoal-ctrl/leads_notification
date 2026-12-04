"use client";

import { Lead, dataHora } from "@/lib/leads";
import { IconBuilding, IconCalendar, IconMoney, IconUndo } from "./icons";

export function ClosedView({
  leads,
  onOpen,
  onReopen,
}: {
  leads: Lead[]; // só fechados, já filtrados
  onOpen: (id: string) => void;
  onReopen: (id: string) => void;
}) {
  const sorted = [...leads].sort((a, b) => (b.fechadoEm ?? b.entrada) - (a.fechadoEm ?? a.entrada));
  const porEmp = Object.entries(
    leads.reduce<Record<string, number>>((acc, l) => ({ ...acc, [l.imovel]: (acc[l.imovel] ?? 0) + 1 }), {}),
  ).sort((a, b) => b[1] - a[1]);

  return (
    <div className="thin-scrollbar flex-1 overflow-y-auto px-4 pb-8 sm:px-6">
      <div className="mx-auto grid max-w-5xl gap-4 lg:grid-cols-[280px_1fr]">
        <section className="h-fit rounded-[20px] bg-surface p-4">
          <p className="eyebrow">Vendas fechadas</p>
          <p className="mt-2 text-5xl font-light text-ink tabular-nums">{leads.length}</p>
          <ul className="mt-4 space-y-2 border-t border-line pt-3 text-sm">
            {porEmp.map(([emp, n]) => (
              <li key={emp} className="flex justify-between">
                <span className="text-ink/90">{emp}</span>
                <span className="font-semibold text-ink tabular-nums">{n}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-2">
          {sorted.map((l) => (
            <article
              key={l.id}
              onClick={() => onOpen(l.id)}
              className="relative flex cursor-pointer items-center gap-3 overflow-hidden rounded-2xl bg-surface p-3 pl-4 hover:bg-surface-3"
            >
              <span className="absolute inset-y-0 left-0 w-1 bg-[var(--stage-fechado)]" />
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-semibold text-ink">{l.nome}</h3>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[13px] text-muted">
                  <span className="flex items-center gap-1">
                    <IconMoney width={13} height={13} /> {l.investimento}
                  </span>
                  <span className="flex items-center gap-1">
                    <IconBuilding width={13} height={13} /> {l.imovel}
                  </span>
                  {l.fechadoEm && (
                    <span className="flex items-center gap-1">
                      <IconCalendar width={13} height={13} /> Fechado em {dataHora(l.fechadoEm)}
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onReopen(l.id);
                }}
                title="Voltar para Negociação"
                className="pill shrink-0 !px-3.5"
              >
                <IconUndo width={16} height={16} />
                <span className="hidden sm:inline">Reabrir</span>
              </button>
            </article>
          ))}
          {sorted.length === 0 && (
            <div className="rounded-xl border border-dashed border-line p-10 text-center text-sm text-muted">Nenhuma venda fechada ainda.</div>
          )}
        </section>
      </div>
    </div>
  );
}
