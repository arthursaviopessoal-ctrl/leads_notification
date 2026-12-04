"use client";

import { useMemo } from "react";
import { DISCARD_COLOR, Lead, STAGES, Settings } from "@/lib/leads";

const DAY = 86400000;
export const PERIODOS = [
  { dias: 7, label: "7 dias" },
  { dias: 30, label: "30 dias" },
  { dias: 60, label: "60 dias" },
];
const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const startOfDay = (ts: number) => {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const fmtDia = (ts: number) => new Date(ts).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

export function Charts({ leads, now, settings, dias }: { leads: Lead[]; now: number; settings: Settings; dias: number }) {

  const d = useMemo(() => {
    const hoje = startOfDay(now);
    const inicio = hoje - (dias - 1) * DAY;
    const noPeriodo = leads.filter((l) => l.entrada >= inicio);
    const anterior = leads.filter((l) => l.entrada >= inicio - dias * DAY && l.entrada < inicio);
    const temAnterior = leads.some((l) => l.entrada < inicio - (dias - 1) * DAY);

    const porDia = Array.from({ length: dias }, (_, i) => {
      const t = inicio + i * DAY;
      return { t, n: noPeriodo.filter((l) => l.entrada >= t && l.entrada < t + DAY).length };
    });

    const semana = DIAS_SEMANA.map((label, i) => ({
      label,
      n: noPeriodo.filter((l) => new Date(l.entrada).getDay() === i).length,
    }));

    const count = (keys: string[], key: (l: Lead) => string | undefined) =>
      Array.from(new Set([...keys, ...noPeriodo.map((l) => key(l) ?? "")]))
        .filter(Boolean)
        .map((k) => {
          const grupo = noPeriodo.filter((l) => key(l) === k);
          return { label: k, n: grupo.length, fechados: grupo.filter((l) => l.status === "fechado").length };
        });

    const fechados = noPeriodo.filter((l) => l.status === "fechado").length;
    const descartados = noPeriodo.filter((l) => l.status === "descartado").length;
    const emAndamento = leads.filter((l) => l.status !== "fechado" && l.status !== "descartado").length;

    return {
      total: noPeriodo.length,
      totalAnterior: temAnterior ? anterior.length : null,
      porDia,
      semana,
      fechados,
      descartados,
      emAndamento,
      hoje: noPeriodo.filter((l) => l.entrada >= hoje).length,
      funil: [
        ...STAGES.map((s) => ({ label: s.nome, cor: s.cor, n: noPeriodo.filter((l) => l.status === s.id).length })),
        { label: "Descartado", cor: DISCARD_COLOR, n: descartados },
      ],
      empreendimentos: count(settings.empreendimentos, (l) => l.imovel).sort((a, b) => b.n - a.n),
      faixas: count(settings.faixas, (l) => l.investimento), // mantém a ordem das faixas
      motivos: count(settings.motivos, (l) => l.motivoDescarte).sort((a, b) => b.n - a.n),
    };
  }, [leads, now, dias, settings]);

  const delta = d.totalAnterior !== null && d.totalAnterior > 0 ? Math.round(((d.total - d.totalAnterior) / d.totalAnterior) * 100) : null;
  const melhorEmp = d.empreendimentos[0];

  return (
    <div className="thin-scrollbar flex-1 overflow-y-auto px-4 pb-8 sm:px-6">
      <div className="space-y-4">

        {/* Números principais */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Stat
            label="Leads no período"
            value={d.total}
            delta={delta !== null ? { v: delta, label: `vs ${dias} dias anteriores` } : undefined}
          />
          <Stat label="Média por dia" value={(d.total / dias).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} sub={`${d.hoje} hoje`} />
          <Stat label="Em andamento" value={d.emAndamento} sub="no funil agora" />
          <Stat label="Taxa de fechamento" value={`${pct(d.fechados, d.total)}%`} sub={`${d.fechados} vendas fechadas`} />
          <Stat label="Descartados" value={`${pct(d.descartados, d.total)}%`} sub={`${d.descartados} leads`} />
        </div>

        <Card title="Leads que entraram por dia" sub={`Últimos ${dias} dias`} className="lg:col-span-2">
          <Columns
            data={d.porDia.map((p) => ({ key: String(p.t), label: fmtDia(p.t), n: p.n, tip: `${fmtDia(p.t)} · ${DIAS_SEMANA[new Date(p.t).getDay()]}` }))}
            labelEvery={dias <= 7 ? 1 : dias <= 30 ? 5 : 10}
          />
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Leads por empreendimento" sub={melhorEmp ? `${melhorEmp.label} é o que mais atrai leads` : undefined}>
            <Bars data={d.empreendimentos.map((e) => ({ label: e.label, n: e.n, extra: `${e.fechados} fechados · ${pct(e.fechados, e.n)}%` }))} />
          </Card>
          <Card title="Onde estão os leads do período" sub="Etapa atual de quem entrou no período">
            <Bars data={d.funil.map((f) => ({ label: f.label, n: f.n, dot: f.cor, extra: `${pct(f.n, d.total)}%` }))} />
          </Card>
          <Card title="Faixa de investimento" sub="Quanto os leads pretendem investir">
            <Bars data={d.faixas.map((f) => ({ label: f.label, n: f.n, extra: `${pct(f.n, d.total)}%` }))} />
          </Card>
          <Card title="Motivos de descarte" sub="Por que os leads não avançam">
            <Bars data={d.motivos.map((m) => ({ label: m.label, n: m.n, extra: `${pct(m.n, d.descartados)}%` }))} muted />
          </Card>
          <Card title="Leads por dia da semana" sub="Ajuda a decidir quando reforçar os anúncios" className="lg:col-span-2">
            <Columns data={d.semana.map((s) => ({ key: s.label, label: s.label, n: s.n, tip: s.label }))} labelEvery={1} short />
          </Card>
        </div>
      </div>
    </div>
  );
}

function Card({ title, sub, children, className = "" }: { title: string; sub?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-[20px] bg-surface p-5 ${className}`}>
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      {sub && <p className="text-[13px] text-muted">{sub}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Stat({
  label,
  value,
  sub,
  delta,
}: {
  label: string;
  value: string | number;
  sub?: string;
  delta?: { v: number; label: string };
}) {
  return (
    <div className="rounded-[20px] bg-surface p-5">
      <p className="eyebrow">{label}</p>
      <p className="mt-2 text-4xl font-light text-ink tabular-nums">{value}</p>
      {delta ? (
        <p className={`mt-0.5 text-xs font-medium ${delta.v >= 0 ? "text-accent-ink" : "text-danger"}`}>
          {delta.v >= 0 ? "▲" : "▼"} {Math.abs(delta.v)}% <span className="font-normal text-muted">{delta.label}</span>
        </p>
      ) : (
        sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>
      )}
    </div>
  );
}

function niceMax(v: number) {
  if (v <= 4) return 4;
  const step = Math.pow(10, Math.floor(Math.log10(v)));
  const m = Math.ceil(v / step);
  const nice = m <= 2 ? 2 : m <= 4 ? 4 : m <= 5 ? 5 : 10;
  return nice * step;
}

// Colunas verticais (uma série só, com tooltip ao passar o mouse/tocar)
function Columns({
  data,
  labelEvery,
  short,
}: {
  data: { key: string; label: string; n: number; tip: string }[];
  labelEvery: number;
  short?: boolean;
}) {
  const max = niceMax(Math.max(0, ...data.map((d) => d.n)));
  const ticks = [max, max / 2, 0];
  return (
    <div className="flex gap-2">
      <div className={`flex flex-col justify-between pb-6 text-right text-[11px] text-muted tabular-nums ${short ? "h-40" : "h-52"}`}>
        {ticks.map((t) => (
          <span key={t} className="-translate-y-1/2 leading-none first:translate-y-0 last:translate-y-0">
            {t}
          </span>
        ))}
      </div>
      <div className="relative min-w-0 flex-1">
        <div className={`absolute inset-x-0 top-0 flex flex-col justify-between ${short ? "h-[136px]" : "h-[184px]"}`}>
          {ticks.map((t) => (
            <div key={t} className="h-px bg-grid" />
          ))}
        </div>
        <div className="relative flex gap-[2px]">
          {data.map((d, i) => (
            <div key={d.key} className="group relative flex min-w-0 flex-1 flex-col items-center">
              <div className={`flex w-full items-end justify-center rounded-md group-hover:bg-surface-2/60 ${short ? "h-[136px]" : "h-[184px]"}`}>
                <div
                  className="w-full max-w-6 rounded-t-[4px] bg-accent transition-[height] duration-300"
                  style={{ height: `${(d.n / max) * 100}%`, minHeight: d.n ? 2 : 0 }}
                />
              </div>
              <span className="mt-1.5 h-4 text-[10px] whitespace-nowrap text-muted">
                {i % labelEvery === 0 || data.length - 1 === i ? d.label : ""}
              </span>
              <div className="pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 text-xs whitespace-nowrap shadow-lg group-hover:block">
                <p className="text-muted">{d.tip}</p>
                <p className="font-semibold text-ink">
                  {d.n} {d.n === 1 ? "lead" : "leads"}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Barras horizontais com o valor na ponta
function Bars({ data, muted }: { data: { label: string; n: number; extra?: string; dot?: string }[]; muted?: boolean }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.label} title={`${d.label}: ${d.n}${d.extra ? ` (${d.extra})` : ""}`}>
          <div className="mb-1 flex items-baseline gap-2 text-sm">
            {d.dot && <span className="h-2 w-2 shrink-0 self-center rounded-full" style={{ background: d.dot }} />}
            <span className="min-w-0 flex-1 truncate text-ink/90">{d.label}</span>
            {d.extra && <span className="text-xs text-muted">{d.extra}</span>}
          </div>
          <div className="flex items-center gap-2">
            <div className="h-3 flex-1">
              <div
                className={`h-full rounded-r-[4px] transition-[width] duration-300 ${muted ? "bg-[var(--stage-descartado)]" : "bg-accent"}`}
                style={{ width: `${(d.n / max) * 100}%`, minWidth: d.n ? 3 : 0 }}
              />
            </div>
            <span className="w-8 text-right text-sm font-semibold text-ink tabular-nums">{d.n}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
