"use client";

import { useEffect, useState } from "react";
import { Lead, TASK_TIPOS, Task, TaskTipo, addDays, dateKey, diaLabel, keyToDate, primeiroNome, tipoById } from "@/lib/leads";
import { IconCalendar, IconCheck, IconClock, IconPlus, IconTrash, IconX } from "./icons";

export type TaskActions = {
  onComplete: (t: Task) => void;
  onPostpone: (t: Task) => void;
  onEdit: (t: Task) => void;
  onOpenLead: (id: string) => void;
};

type Props = TaskActions & {
  tarefas: Task[];
  leads: Lead[];
  now: number;
  onNew: (data: string) => void;
};

export function TasksView({ tarefas, leads, now, onNew, ...actions }: Props) {
  const hoje = dateKey(now);
  const [dia, setDia] = useState(hoje);
  const [mostrarFeitas, setMostrarFeitas] = useState(false);
  const leadById = (id?: string) => (id ? leads.find((l) => l.id === id) : undefined);

  const atrasadas = tarefas.filter((t) => t.status === "pendente" && t.data < hoje).sort(porDataHora);
  const doDia = tarefas.filter((t) => t.data === dia).sort(porDataHora);
  const pendentes = doDia.filter((t) => t.status === "pendente");
  const encerradas = doDia.filter((t) => t.status !== "pendente");
  const dias = Array.from({ length: 7 }, (_, i) => addDays(hoje, i));
  const pendentesNoDia = (k: string) => tarefas.filter((t) => t.data === k && t.status === "pendente").length;

  return (
    <div className="thin-scrollbar flex-1 overflow-y-auto px-4 pb-8 sm:px-6">
      <div className="max-w-3xl space-y-4">
        {/* Seletor de dia */}
        <div className="flex items-center gap-2">
          <div className="no-scrollbar flex min-w-0 flex-1 gap-1.5 overflow-x-auto">
            {dias.map((k) => {
              const on = k === dia;
              const n = pendentesNoDia(k);
              const d = keyToDate(k);
              return (
                <button
                  key={k}
                  onClick={() => setDia(k)}
                  aria-pressed={on}
                  className={`flex w-14 shrink-0 flex-col items-center rounded-xl py-2 transition ${
                    on ? "bg-accent text-on-accent" : "bg-surface text-muted hover:text-ink"
                  }`}
                >
                  <span className="text-[11px] font-medium uppercase">
                    {k === hoje ? "Hoje" : d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "")}
                  </span>
                  <span className={`text-lg leading-tight font-semibold ${on ? "" : "text-ink"}`}>{d.getDate()}</span>
                  <span className={`h-1.5 w-1.5 rounded-full ${n ? (on ? "bg-on-accent" : "bg-accent") : "bg-transparent"}`} />
                </button>
              );
            })}
            <label className="relative flex w-14 shrink-0 cursor-pointer flex-col items-center justify-center rounded-xl bg-surface text-muted hover:text-ink">
              <IconCalendar width={18} height={18} />
              <span className="mt-1 text-[10px]">Outro dia</span>
              <input
                type="date"
                value={dia}
                onChange={(e) => e.target.value && setDia(e.target.value)}
                className="absolute inset-0 cursor-pointer opacity-0"
                aria-label="Escolher outro dia"
              />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold text-ink first-letter:uppercase">
            {diaLabel(dia, hoje)}
            {dia !== hoje && dia !== addDays(hoje, 1) && dia !== addDays(hoje, -1) ? "" : ` · ${keyToDate(dia).toLocaleDateString("pt-BR", { day: "2-digit", month: "long" })}`}
          </h2>
          <button
            onClick={() => onNew(dia < hoje ? hoje : dia)}
            className="flex h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent hover:brightness-110"
          >
            <IconPlus width={16} height={16} /> Nova tarefa
          </button>
        </div>

        {dia === hoje && atrasadas.length > 0 && (
          <section className="rounded-2xl border border-danger/30 bg-danger-soft p-2">
            <h3 className="px-2 pt-1 pb-2 text-xs font-semibold tracking-wide text-danger uppercase">Atrasadas · {atrasadas.length}</h3>
            <ul className="space-y-1.5">
              {atrasadas.map((t) => (
                <TaskRow key={t.id} task={t} lead={leadById(t.leadId)} hoje={hoje} mostrarData {...actions} />
              ))}
            </ul>
          </section>
        )}

        <section className="rounded-[20px] bg-surface p-2">
          {pendentes.length > 0 ? (
            <ul className="space-y-1.5">
              {pendentes.map((t) => (
                <TaskRow key={t.id} task={t} lead={leadById(t.leadId)} hoje={hoje} {...actions} />
              ))}
            </ul>
          ) : (
            <p className="px-3 py-8 text-center text-sm text-muted">
              {encerradas.length ? "Tudo feito por aqui 🎉" : "Nenhuma tarefa para este dia."}
            </p>
          )}
        </section>

        {encerradas.length > 0 && (
          <section>
            <button onClick={() => setMostrarFeitas((m) => !m)} className="px-1 text-sm font-medium text-muted hover:text-ink">
              {mostrarFeitas ? "▾" : "▸"} Concluídas e canceladas ({encerradas.length})
            </button>
            {mostrarFeitas && (
              <ul className="mt-2 space-y-1.5 rounded-[20px] bg-surface p-2">
                {encerradas.map((t) => (
                  <TaskRow key={t.id} task={t} lead={leadById(t.leadId)} hoje={hoje} {...actions} />
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function porDataHora(a: Task, b: Task) {
  return a.data.localeCompare(b.data) || (a.hora ?? "99").localeCompare(b.hora ?? "99");
}

export function TaskRow({
  task,
  lead,
  hoje,
  mostrarData,
  onComplete,
  onPostpone,
  onEdit,
  onOpenLead,
}: TaskActions & { task: Task; lead?: Lead; hoje: string; mostrarData?: boolean }) {
  const tipo = tipoById(task.tipo);
  const feita = task.status === "feita";
  const cancelada = task.status === "cancelada";
  return (
    <li
      onClick={() => onEdit(task)}
      className="flex cursor-pointer items-center gap-3 rounded-xl bg-surface-2 px-3 py-2.5 hover:bg-surface-3"
    >
      <button
        onClick={(e) => {
          e.stopPropagation();
          if (!cancelada) onComplete(task);
        }}
        aria-label={feita ? "Marcar como pendente" : "Marcar como feita"}
        disabled={cancelada}
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
          feita ? "border-accent bg-accent text-on-accent" : cancelada ? "border-line" : "border-muted hover:border-accent"
        }`}
      >
        {feita && <IconCheck width={14} height={14} strokeWidth={3} />}
        {cancelada && <IconX width={12} height={12} className="text-muted" />}
      </button>
      <span className="text-lg leading-none" aria-hidden>
        {tipo.emoji}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`truncate text-[15px] ${feita || cancelada ? "text-muted line-through" : "text-ink"}`}>{task.titulo}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted">
          {mostrarData && (
            <span className={task.status === "pendente" && task.data < hoje ? "font-medium text-danger" : ""}>{diaLabel(task.data, hoje)}</span>
          )}
          {task.hora && (
            <span className="flex items-center gap-1">
              <IconClock width={12} height={12} /> {task.hora}
            </span>
          )}
          {lead && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenLead(lead.id);
              }}
              className="rounded-full bg-accent-soft px-2 py-px font-medium text-accent-ink hover:underline"
            >
              {lead.nome}
            </button>
          )}
          {task.adiamentos > 0 && <span>adiada {task.adiamentos}x</span>}
          {cancelada && <span>cancelada</span>}
          {task.automatica && !feita && !cancelada && <span>automática</span>}
        </div>
      </div>
      {task.status === "pendente" && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onPostpone(task);
          }}
          className="shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-surface hover:text-ink"
        >
          Adiar
        </button>
      )}
    </li>
  );
}

// ---------- Modal de criar / editar tarefa ----------

export type TaskDraft = Partial<Task> & { data: string };

export function TaskModal({
  draft,
  leads,
  hoje,
  onClose,
  onSave,
  onComplete,
  onPostpone,
  onCancel,
  onReopen,
  onDelete,
}: {
  draft: TaskDraft;
  leads: Lead[];
  hoje: string;
  onClose: () => void;
  onSave: (t: TaskDraft & { titulo: string; tipo: TaskTipo }) => void;
  onComplete: () => void;
  onPostpone: () => void;
  onCancel: () => void;
  onReopen: () => void;
  onDelete: () => void;
}) {
  const existente = Boolean(draft.id);
  const [titulo, setTitulo] = useState(draft.titulo ?? "");
  const [tipo, setTipo] = useState<TaskTipo>(draft.tipo ?? "responder");
  const [data, setData] = useState(draft.data);
  const [hora, setHora] = useState(draft.hora ?? "");
  const [leadId, setLeadId] = useState(draft.leadId ?? "");
  const [obs, setObs] = useState(draft.obs ?? "");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const leadsOrdenados = [...leads]
    .filter((l) => l.status !== "descartado" || l.id === leadId)
    .sort((a, b) => a.nome.localeCompare(b.nome));

  const salvar = () => {
    const lead = leads.find((l) => l.id === leadId);
    const t = titulo.trim() || `${tipoById(tipo).nome}${lead ? ` — ${primeiroNome(lead.nome)}` : ""}`;
    onSave({ ...draft, titulo: t, tipo, data, hora: hora || undefined, leadId: leadId || undefined, obs: obs.trim() || undefined });
  };

  const status = draft.status ?? "pendente";
  const input = "h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-[15px] text-ink outline-none focus:border-accent";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
      <div className="fade-in absolute inset-0 bg-[var(--overlay)] backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={existente ? "Editar tarefa" : "Nova tarefa"}
        className="pop-in relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl shadow-black/50"
      >
        <header className="flex items-center gap-3 border-b border-line px-5 py-3.5">
          <h2 className="flex-1 text-lg font-semibold text-ink">{existente ? "Tarefa" : "Nova tarefa"}</h2>
          {existente && status !== "pendente" && (
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${status === "feita" ? "bg-accent-soft text-accent-ink" : "bg-danger-soft text-danger"}`}>
              {status === "feita" ? "Executada" : "Cancelada"}
            </span>
          )}
          <button onClick={onClose} aria-label="Fechar" className="rounded-full p-2 text-muted hover:bg-surface-3 hover:text-ink">
            <IconX width={20} height={20} />
          </button>
        </header>

        <div className="thin-scrollbar flex-1 space-y-4 overflow-y-auto p-5">
          {existente && (
            <div className="grid grid-cols-3 gap-2">
              {status === "pendente" ? (
                <>
                  <button onClick={onComplete} className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-accent text-sm font-semibold text-on-accent hover:brightness-110">
                    <IconCheck width={16} height={16} /> Executada
                  </button>
                  <button onClick={onPostpone} className="h-11 rounded-full bg-surface-2 text-sm font-semibold text-ink hover:bg-surface-3">
                    Adiar 1 dia
                  </button>
                  <button onClick={onCancel} className="h-11 rounded-full text-sm font-semibold text-danger hover:bg-danger-soft">
                    Cancelar tarefa
                  </button>
                </>
              ) : (
                <button onClick={onReopen} className="col-span-3 h-11 rounded-full bg-surface-2 text-sm font-semibold text-ink hover:bg-surface-3">
                  Voltar para pendente
                </button>
              )}
            </div>
          )}

          <Field label="O que fazer">
            <input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex.: Responder sobre condições de pagamento"
              autoFocus={!existente}
              className={`${input} placeholder:text-muted`}
            />
          </Field>

          <Field label="Tipo">
            <div className="flex flex-wrap gap-1.5">
              {TASK_TIPOS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTipo(t.id)}
                  aria-pressed={tipo === t.id}
                  className={`rounded-full px-3 py-1.5 text-sm transition ${
                    tipo === t.id ? "bg-accent-soft font-medium text-ink ring-1 ring-accent" : "bg-surface-2 text-muted hover:text-ink"
                  }`}
                >
                  {t.emoji} {t.nome}
                </button>
              ))}
            </div>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Data">
              <input type="date" value={data} onChange={(e) => e.target.value && setData(e.target.value)} className={input} />
              <div className="mt-1.5 flex gap-1">
                {[0, 1, 7].map((n) => (
                  <button
                    key={n}
                    onClick={() => setData(addDays(hoje, n))}
                    className={`rounded-md px-2 py-0.5 text-xs ${data === addDays(hoje, n) ? "bg-accent-soft text-accent-ink" : "text-muted hover:text-ink"}`}
                  >
                    {n === 0 ? "Hoje" : n === 1 ? "Amanhã" : "+1 semana"}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Horário (opcional)">
              <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} className={input} />
            </Field>
          </div>

          <Field label="Lead vinculado (opcional)">
            <select value={leadId} onChange={(e) => setLeadId(e.target.value)} className={input}>
              <option value="">Sem lead</option>
              {leadsOrdenados.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nome} — {l.imovel}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Observação (opcional)">
            <textarea
              value={obs}
              onChange={(e) => setObs(e.target.value)}
              rows={2}
              className="w-full resize-none rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-[15px] text-ink outline-none focus:border-accent"
            />
          </Field>

          {existente && (draft.adiamentos ?? 0) > 0 && (
            <p className="text-xs text-muted">Essa tarefa já foi adiada {draft.adiamentos}x.</p>
          )}
        </div>

        <footer className="flex items-center gap-2 border-t border-line px-5 py-3">
          {existente && (
            <button
              onClick={() => confirm("Excluir esta tarefa de vez?") && onDelete()}
              aria-label="Excluir tarefa"
              className="rounded-xl p-2.5 text-muted hover:bg-danger-soft hover:text-danger"
            >
              <IconTrash width={18} height={18} />
            </button>
          )}
          <div className="flex-1" />
          <button onClick={onClose} className="h-11 rounded-full px-4 text-sm font-semibold text-muted hover:text-ink">
            Fechar
          </button>
          <button onClick={salvar} className="h-11 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent hover:brightness-110">
            {existente ? "Salvar" : "Criar tarefa"}
          </button>
        </footer>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-ink">{label}</p>
      {children}
    </div>
  );
}
