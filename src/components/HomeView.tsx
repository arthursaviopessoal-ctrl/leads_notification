"use client";

import { BOARD_STAGES, Lead, Task, dateKey } from "@/lib/leads";
import { IconArrowUpRight } from "./icons";

type Destino = "funil" | "tarefas" | "fechados";

export function HomeView({
  leads,
  tarefas,
  now,
  onGo,
}: {
  leads: Lead[];
  tarefas: Task[];
  now: number;
  onGo: (v: Destino) => void;
}) {
  const hoje = dateKey(now);
  const inicioMes = new Date(now);
  inicioMes.setDate(1);
  inicioMes.setHours(0, 0, 0, 0);

  const semContato = leads.filter((l) => l.status === "novo" && !l.contatadoEm).length;
  const tarefasHoje = tarefas.filter((t) => t.status === "pendente" && t.data === hoje).length;
  const atrasadas = tarefas.filter((t) => t.status === "pendente" && t.data < hoje).length;
  const negociacao = leads.filter((l) => l.status === "negociacao").length;
  const fechadosMes = leads.filter((l) => l.status === "fechado" && (l.fechadoEm ?? 0) >= inicioMes.getTime()).length;

  const cards: { eyebrow: string; titulo: string; n: number; unidade: [string, string]; desc: string; botao: string; destino: Destino; alerta?: boolean }[] = [
    {
      eyebrow: "Agora · sem contato",
      titulo: "Leads esperando mensagem",
      n: semContato,
      unidade: ["lead", "leads"],
      desc: semContato ? "Chegaram e ainda não receberam mensagem." : "Todo mundo já foi chamado. 👏",
      botao: "Chamar agora",
      destino: "funil",
      alerta: semContato > 0,
    },
    {
      eyebrow: "Hoje · agenda",
      titulo: "Tarefas do dia",
      n: tarefasHoje + atrasadas,
      unidade: ["tarefa", "tarefas"],
      desc: atrasadas ? `${atrasadas} ${atrasadas === 1 ? "atrasada" : "atrasadas"} de dias anteriores.` : "Nada atrasado.",
      botao: "Ver tarefas",
      destino: "tarefas",
    },
    {
      eyebrow: "Funil · negociação",
      titulo: "Em negociação",
      n: negociacao,
      unidade: ["lead", "leads"],
      desc: "Propostas e condições em discussão.",
      botao: "Ver no funil",
      destino: "funil",
    },
    {
      eyebrow: "Mês · vendas",
      titulo: "Fechados no mês",
      n: fechadosMes,
      unidade: ["venda", "vendas"],
      desc: fechadosMes ? "Vendas concluídas neste mês." : "Nenhuma venda fechada neste mês ainda.",
      botao: "Ver fechados",
      destino: "fechados",
    },
  ];

  return (
    <div className="thin-scrollbar flex-1 space-y-4 overflow-y-auto px-4 pb-8 sm:px-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <section key={c.titulo} className={`flex flex-col rounded-[20px] bg-surface p-5 ${c.alerta ? "ring-1 ring-accent/60" : ""}`}>
            <p className={`eyebrow ${c.alerta ? "!text-accent-ink" : ""}`}>{c.eyebrow}</p>
            <h2 className="mt-1.5 text-xl font-semibold text-ink">{c.titulo}</h2>
            <p className="mt-3 flex items-baseline gap-2">
              <span className="text-5xl leading-none font-light text-ink tabular-nums">{c.n}</span>
              <span className="text-sm text-muted">{c.n === 1 ? c.unidade[0] : c.unidade[1]}</span>
            </p>
            <p className="mt-3 flex-1 text-[13px] text-muted">{c.desc}</p>
            <div className="mt-4">
              <button onClick={() => onGo(c.destino)} className={`pill ${c.alerta ? "pill-primary" : ""}`}>
                {c.botao} <IconArrowUpRight width={15} height={15} />
              </button>
            </div>
          </section>
        ))}
      </div>

      <section className="rounded-[20px] bg-surface p-5">
        <h2 className="text-lg font-semibold text-ink">Como está o funil</h2>
        <p className="text-[13px] text-muted">do lead novo até a venda</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {BOARD_STAGES.map((s, i) => {
            const n = leads.filter((l) => l.status === s.id).length;
            return (
              <button
                key={s.id}
                onClick={() => onGo("funil")}
                className="rounded-2xl bg-surface-2 p-4 text-left transition hover:bg-surface-3"
              >
                <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <span className="h-2 w-2 rounded-full" style={{ background: s.cor }} />
                  {i + 1} · {s.nome}
                </p>
                <p className="mt-2 text-3xl font-light text-ink tabular-nums">{n}</p>
                <p className="mt-1 text-xs text-muted">{s.descricao}</p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
