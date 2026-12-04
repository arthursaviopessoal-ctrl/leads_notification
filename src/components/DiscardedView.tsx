"use client";

import { Lead, dataHora, stageById } from "@/lib/leads";
import { IconBuilding, IconMoney, IconUndo } from "./icons";

export function DiscardedView({
  leads,
  motivos,
  onOpen,
  onRestore,
}: {
  leads: Lead[]; // só descartados, já filtrados
  motivos: string[];
  onOpen: (id: string) => void;
  onRestore: (id: string) => void;
}) {
  const todos = Array.from(new Set([...motivos, ...leads.map((l) => l.motivoDescarte ?? "")])).filter(Boolean);
  const counts = todos.map((m) => ({ m, n: leads.filter((l) => l.motivoDescarte === m).length })).sort(
    (a, b) => b.n - a.n,
  );
  const max = Math.max(1, ...counts.map((c) => c.n));
  const sorted = [...leads].sort((a, b) => (b.descartadoEm ?? 0) - (a.descartadoEm ?? 0));

  return (
    <div className="thin-scrollbar flex-1 overflow-y-auto px-4 pb-8 sm:px-6">
      <div className="mx-auto grid max-w-5xl gap-4 lg:grid-cols-[320px_1fr]">
        <section className="h-fit rounded-2xl border border-line bg-surface p-4">
          <p className="eyebrow">Motivos</p>
          <h2 className="mt-1 text-lg font-semibold text-ink">Por que estão sendo descartados</h2>
          <p className="text-xs text-muted">{leads.length} leads descartados</p>
          <ul className="mt-4 space-y-2.5">
            {counts.map(({ m, n }) => (
              <li key={m}>
                <div className="flex justify-between text-sm">
                  <span className="text-ink/90">{m}</span>
                  <span className="font-semibold text-ink tabular-nums">{n}</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-surface-2">
                  <div
                    className="h-full rounded-full bg-[var(--stage-descartado)] transition-all"
                    style={{ width: `${(n / max) * 100}%`, opacity: n ? 1 : 0 }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-2">
          {sorted.map((l) => (
            <article
              key={l.id}
              onClick={() => onOpen(l.id)}
              className="flex cursor-pointer items-center gap-3 rounded-2xl bg-surface p-3 hover:bg-surface-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate font-semibold text-ink">{l.nome}</h3>
                  <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger">{l.motivoDescarte}</span>
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[13px] text-muted">
                  <span className="flex items-center gap-1">
                    <IconMoney width={13} height={13} /> {l.investimento}
                  </span>
                  <span className="flex items-center gap-1">
                    <IconBuilding width={13} height={13} /> {l.imovel}
                  </span>
                  {l.descartadoEm && <span>Descartado em {dataHora(l.descartadoEm)}</span>}
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onRestore(l.id);
                }}
                title={`Restaurar para ${stageById(l.etapaAntesDescarte ?? "novo").nome}`}
                className="pill shrink-0 !px-3.5"
              >
                <IconUndo width={16} height={16} />
                <span className="hidden sm:inline">Restaurar</span>
              </button>
            </article>
          ))}
          {sorted.length === 0 && (
            <div className="rounded-xl border border-dashed border-line p-10 text-center text-sm text-muted">
              Nenhum lead descartado.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
