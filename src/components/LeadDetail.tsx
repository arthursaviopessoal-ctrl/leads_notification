"use client";

import { useEffect, useState } from "react";
import {
  DISCARD_COLOR,
  Lead,
  STAGES,
  StageId,
  Task,
  dataHora,
  nextStage,
  primeiroNome,
  stageById,
  tempoDesde,
  whatsappLink,
} from "@/lib/leads";
import {
  IconArrowRight,
  IconBan,
  IconBuilding,
  IconCalendar,
  IconCheck,
  IconMoney,
  IconPhone,
  IconTag,
  IconTrash,
  IconUndo,
  IconWhatsApp,
  IconX,
  IconPlus,
} from "./icons";
import { TaskActions, TaskRow } from "./TasksView";

type Props = {
  lead: Lead;
  now: number;
  mensagem: string;
  onClose: () => void;
  onApprove: () => void;
  onDiscard: () => void;
  onRestore: () => void;
  onDelete: () => void;
  onMove: (s: StageId) => void;
  onAddNote: (t: string) => void;
  onRemoveNote: (noteId: string) => void;
  tarefas: Task[];
  hoje: string;
  taskActions: TaskActions;
  onNewTask: () => void;
  onWhatsApp: () => void;
};

export function LeadDetail({
  lead,
  now,
  mensagem,
  onClose,
  onApprove,
  onDiscard,
  onRestore,
  onDelete,
  onMove,
  onAddNote,
  onRemoveNote,
  tarefas,
  hoje,
  taskActions,
  onNewTask,
  onWhatsApp,
}: Props) {
  const [nota, setNota] = useState("");
  const descartado = lead.status === "descartado";
  const stage = descartado ? null : stageById(lead.status as StageId);
  const next = descartado ? null : nextStage(lead.status as StageId);
  const cor = stage?.cor ?? DISCARD_COLOR;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const salvarNota = () => {
    const t = nota.trim();
    if (!t) return;
    onAddNote(t);
    setNota("");
  };

  const iniciais = lead.nome
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("");

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6">
      <div className="fade-in absolute inset-0 bg-[var(--overlay)] backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Lead ${lead.nome}`}
        className="pop-in relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-line bg-surface-2 shadow-2xl shadow-black/50"
      >
        {/* Cabeçalho, no estilo do topo de uma conversa do WhatsApp */}
        <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3 sm:px-5">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white"
            style={{ background: cor }}
          >
            {iniciais}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg leading-tight font-semibold text-ink">{lead.nome}</h2>
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <span className="h-2 w-2 rounded-full" style={{ background: cor }} />
              {stage?.nome ?? "Descartado"} · chegou {tempoDesde(lead.entrada, now)}
            </p>
          </div>
          <button onClick={onClose} aria-label="Fechar" className="rounded-full p-2.5 text-muted hover:bg-surface-3 hover:text-ink">
            <IconX width={22} height={22} />
          </button>
        </header>

        <div className="thin-scrollbar grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[1fr_300px] md:overflow-hidden">
          {/* Coluna principal: ações + dados */}
          <div className="space-y-5 p-4 sm:p-5 md:overflow-y-auto">
            <div className="space-y-2">
              <a
                href={whatsappLink(lead, mensagem)}
                onClick={onWhatsApp}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent text-[15px] font-semibold text-on-accent shadow-sm hover:brightness-110 active:scale-[.99]"
              >
                <IconWhatsApp width={20} height={20} /> Falar no WhatsApp
              </a>
              {descartado ? (
                <button
                  onClick={onRestore}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-line text-[15px] font-semibold text-ink hover:bg-surface-3"
                >
                  <IconUndo /> Restaurar para {stageById(lead.etapaAntesDescarte ?? "novo").nome}
                </button>
              ) : (
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <button
                    onClick={onApprove}
                    disabled={!next}
                    className="flex h-12 items-center justify-center gap-2 rounded-full bg-surface-3 px-4 text-[15px] font-semibold text-ink hover:brightness-110 active:scale-[.99] disabled:bg-accent-soft disabled:text-accent-ink"
                  >
                    {next ? (
                      <>
                        <IconCheck className="text-accent-ink" />
                        <span className="flex flex-col items-start leading-tight">
                          Aprovar
                          <span className="flex items-center gap-1 text-[11px] font-medium text-muted">
                            <IconArrowRight width={11} height={11} /> {stageById(next).nome}
                          </span>
                        </span>
                      </>
                    ) : (
                      <>
                        <IconCheck /> Venda fechada
                      </>
                    )}
                  </button>
                  <button
                    onClick={onDiscard}
                    className="flex h-12 items-center justify-center gap-2 rounded-full px-4 text-[15px] font-semibold text-danger hover:bg-danger-soft"
                  >
                    <IconBan /> Descartar
                  </button>
                </div>
              )}
            </div>

            {descartado && (
              <div className="rounded-xl bg-danger-soft px-4 py-3 text-sm">
                <p className="font-semibold text-danger">Motivo: {lead.motivoDescarte}</p>
                {lead.descartadoEm && <p className="mt-0.5 text-muted">Descartado em {dataHora(lead.descartadoEm)}</p>}
              </div>
            )}

            {!descartado && (
              <section>
                <h3 className="mb-2 text-xs font-semibold tracking-wide text-accent-ink uppercase">Etapa</h3>
                <div className="grid grid-cols-3 gap-1.5">
                  {STAGES.map((s) => {
                    const on = s.id === lead.status;
                    return (
                      <button
                        key={s.id}
                        onClick={() => onMove(s.id)}
                        aria-pressed={on}
                        className={`flex h-10 items-center justify-center gap-1.5 rounded-lg px-1 text-xs font-medium transition ${
                          on ? "bg-accent-soft text-ink ring-1 ring-accent" : "bg-surface text-muted hover:text-ink"
                        }`}
                      >
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.cor }} />
                        <span className="truncate">{s.nome}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            <section>
              <h3 className="mb-1 text-xs font-semibold tracking-wide text-accent-ink uppercase">Dados do lead</h3>
              <dl className="divide-y divide-line/70">
                <Row icon={<IconPhone />} label="Telefone">
                  <a href={`tel:${lead.telefone.replace(/[^\d+]/g, "")}`} className="underline-offset-2 hover:underline">
                    {lead.telefone}
                  </a>
                </Row>
                <Row icon={<IconMoney />} label="Investimento">{lead.investimento}</Row>
                <Row icon={<IconBuilding />} label="Empreendimento">{lead.imovel}</Row>
                <Row icon={<IconTag />} label="Origem">{lead.origem}</Row>
                <Row icon={<IconCalendar />} label="Entrada">{dataHora(lead.entrada)}</Row>
              </dl>
            </section>

            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold tracking-wide text-accent-ink uppercase">Tarefas</h3>
                <button onClick={onNewTask} className="flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-accent-ink hover:bg-accent-soft">
                  <IconPlus width={14} height={14} /> Nova tarefa
                </button>
              </div>
              {tarefas.length > 0 ? (
                <ul className="space-y-1.5">
                  {[...tarefas]
                    .sort((a, b) => Number(a.status !== "pendente") - Number(b.status !== "pendente") || a.data.localeCompare(b.data))
                    .map((t) => (
                      <TaskRow key={t.id} task={t} hoje={hoje} mostrarData {...taskActions} />
                    ))}
                </ul>
              ) : (
                <p className="rounded-xl bg-surface px-3 py-3 text-sm text-muted">Nenhuma tarefa para este lead.</p>
              )}
            </section>

            <div className="border-t border-line/70 pt-3">
              <button
                onClick={onDelete}
                className="-ml-2 flex h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-danger hover:bg-danger-soft"
              >
                <IconTrash width={16} height={16} /> Excluir lead
              </button>
            </div>
          </div>

          {/* Coluna de notas, com cara de conversa */}
          <aside className="wallpaper flex min-h-[280px] flex-col border-t border-line md:min-h-0 md:border-t-0 md:border-l">
            <h3 className="px-4 pt-4 text-xs font-semibold tracking-wide text-accent-ink uppercase">Notas sobre {primeiroNome(lead.nome)}</h3>
            <ul className="thin-scrollbar flex flex-1 flex-col gap-2 overflow-y-auto px-4 py-3">
              {lead.notas.map((n) => (
                <li key={n.id} className="group relative ml-auto max-w-[95%] rounded-lg rounded-tr-none bg-note px-3 py-2 text-sm text-ink shadow-sm">
                  <p className="pr-5 whitespace-pre-wrap">{n.text}</p>
                  <p className="mt-1 text-right text-[11px] text-muted">{dataHora(n.at)}</p>
                  <button
                    onClick={() => onRemoveNote(n.id)}
                    aria-label="Apagar nota"
                    className="absolute top-1.5 right-1.5 rounded p-1 text-muted opacity-60 hover:text-danger hover:opacity-100"
                  >
                    <IconTrash width={13} height={13} />
                  </button>
                </li>
              ))}
              {lead.notas.length === 0 && (
                <li className="m-auto rounded-lg bg-surface-2/80 px-3 py-1.5 text-center text-xs text-muted">Nenhuma nota ainda</li>
              )}
            </ul>
            <div className="flex items-end gap-2 border-t border-line bg-surface p-2">
              <textarea
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    salvarNota();
                  }
                }}
                rows={1}
                placeholder="Escreva uma nota"
                className="max-h-28 min-h-10 flex-1 resize-none rounded-lg bg-surface-2 px-3 py-2.5 text-[15px] text-ink outline-none placeholder:text-muted"
              />
              <button
                onClick={salvarNota}
                disabled={!nota.trim()}
                aria-label="Adicionar nota"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent disabled:opacity-40"
              >
                <IconArrowRight width={18} height={18} />
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function Row({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <span className="mt-0.5 text-muted">{icon}</span>
      <dt className="sr-only">{label}</dt>
      <dd className="min-w-0 flex-1">
        <p className="text-xs text-muted">{label}</p>
        <p className="text-[15px] text-ink">{children}</p>
      </dd>
    </div>
  );
}
