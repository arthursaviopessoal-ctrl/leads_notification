"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Lead, Saude, StageId, Task, dateKey, diaLabel, nextStage, primeiroNome, stageById } from "@/lib/leads";
import { telegramNovoLead, telegramVerificar } from "@/lib/telegram";
import { useLeads } from "@/lib/useLeads";
import { useSettings } from "@/lib/useSettings";
import { Board } from "./Board";
import { Charts, PERIODOS } from "./Charts";
import { ClosedView } from "./ClosedView";
import { TaskActions, TaskDraft, TaskModal, TasksView } from "./TasksView";
import { DiscardModal } from "./DiscardModal";
import { DiscardedView } from "./DiscardedView";
import { LeadDetail } from "./LeadDetail";
import { NewLeadsReminder } from "./NewLeadsReminder";
import { SettingsView } from "./SettingsView";
import {
  IconArchive,
  IconCalendar,
  IconChart,
  IconCheck,
  IconHome,
  IconKanban,
  IconMoon,
  IconMore,
  IconSearch,
  IconSettings,
  IconSun,
  IconWhatsApp,
  IconX,
} from "./icons";
import { HomeView } from "./HomeView";

type View = "inicio" | "funil" | "tarefas" | "fechados" | "descartados" | "graficos" | "config";

type NavItem = { id: View; label: string; sub: string; curto: string; titulo: string; icon: typeof IconKanban };
const NAV_SECOES: { titulo: string; itens: NavItem[] }[] = [
  {
    titulo: "Atendimento",
    itens: [
      { id: "inicio", label: "Início", sub: "o que precisa de atenção", curto: "Início", titulo: "Início", icon: IconHome },
      { id: "funil", label: "Funil", sub: "leads em andamento", curto: "Funil", titulo: "Funil de leads", icon: IconKanban },
      { id: "tarefas", label: "Tarefas", sub: "agenda do dia", curto: "Tarefas", titulo: "Tarefas", icon: IconCalendar },
    ],
  },
  {
    titulo: "Leads",
    itens: [
      { id: "fechados", label: "Fechados", sub: "vendas concluídas", curto: "Fechados", titulo: "Vendas fechadas", icon: IconCheck },
      { id: "descartados", label: "Descartados", sub: "fora do funil", curto: "Descart.", titulo: "Leads descartados", icon: IconArchive },
    ],
  },
  {
    titulo: "Análise",
    itens: [{ id: "graficos", label: "Gráficos", sub: "resumo do negócio", curto: "Gráficos", titulo: "Gráficos e resumo", icon: IconChart }],
  },
];
const NAV: NavItem[] = [
  ...NAV_SECOES.flatMap((s) => s.itens),
  { id: "config", label: "Configurações", sub: "ajustes do sistema", curto: "Ajustes", titulo: "Configurações", icon: IconSettings },
];
// Barra inferior do celular (o resto fica no "Menu")
const NAV_MOBILE: View[] = ["inicio", "funil", "tarefas", "graficos"];

export default function App() {
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);
  // Leads que entraram por fora (Meta, outro aparelho) aparecem com um aviso
  const api = useLeads({
    onNovos: (novos) =>
      setToast({
        msg: novos.length === 1 ? `🔔 Lead novo: ${novos[0].nome}` : `🔔 ${novos.length} leads novos chegaram`,
      }),
  });
  const { settings, update: updateSettings, aplicarTelegram, reset: resetSettings } = useSettings();
  const { leads, tarefas } = api;
  const [now, setNow] = useState(0);
  const [view, setViewState] = useState<View>("inicio");
  const [menuAberto, setMenuAberto] = useState(false);
  const [dias, setDias] = useState(30);
  const setView = (v: View) => {
    setViewState(v);
    setMenuAberto(false);
  };
  const [openId, setOpenId] = useState<string | null>(null);
  const [discardId, setDiscardId] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [imovel, setImovel] = useState("");
  const [faixa, setFaixa] = useState("");
  const [taskDraft, setTaskDraft] = useState<TaskDraft | null>(null);

  // Confere os avisos ao abrir e a cada hora com o painel aberto (não manda mensagem)
  const [saude, setSaude] = useState<Saude | null>(null);
  const conferirAvisos = useCallback(async () => {
    const r = await telegramVerificar();
    if (r.saude) setSaude(r.saude);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    conferirAvisos();
    const t = setInterval(conferirAvisos, 60 * 60 * 1000);
    return () => clearInterval(t);
  }, [conferirAvisos]);

  // Relógio pro "há X min" (atualiza a cada minuto)
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const filtered = useMemo(() => {
    if (!leads) return [];
    const q = busca.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, "");
    return leads.filter((l) => {
      if (imovel && l.imovel !== imovel) return false;
      if (faixa && l.investimento !== faixa) return false;
      if (!q) return true;
      return l.nome.toLowerCase().includes(q) || (qDigits.length >= 3 && l.telefone.replace(/\D/g, "").includes(qDigits));
    });
  }, [leads, busca, imovel, faixa]);

  if (!leads || !tarefas || !settings || !now) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center text-sm text-muted">
        {api.erro ? (
          <>
            <p className="font-semibold text-danger">Não consegui carregar os dados</p>
            <p>{api.erro}</p>
            <button onClick={() => location.reload()} className="pill mt-2">Tentar de novo</button>
          </>
        ) : (
          "Carregando…"
        )}
      </div>
    );
  }

  const hoje = dateKey(now);
  const ativos = filtered.filter((l) => l.status !== "descartado" && l.status !== "fechado");
  const fechados = filtered.filter((l) => l.status === "fechado");
  const totalFechados = leads.filter((l) => l.status === "fechado").length;
  const tarefasHoje = tarefas.filter((t) => t.status === "pendente" && t.data <= hoje).length;
  const descartados = filtered.filter((l) => l.status === "descartado");
  const totalDescartados = leads.filter((l) => l.status === "descartado").length;
  const semContato = leads.filter((l) => l.status === "novo" && !l.contatadoEm);
  const openLead = leads.find((l) => l.id === openId) ?? null;
  const discardLead = leads.find((l) => l.id === discardId) ?? null;
  const hasFilter = busca || imovel || faixa;
  const atual = NAV.find((n) => n.id === view)!;
  const badges: Partial<Record<View, { n: number; destaque: boolean }>> = {
    funil: { n: semContato.length, destaque: true },
    tarefas: { n: tarefasHoje, destaque: true },
    fechados: { n: totalFechados, destaque: false },
    descartados: { n: totalDescartados, destaque: false },
  };

  const open = (id: string) => {
    setOpenId(id);
    api.markSeen(id);
  };

  const withUndo = (lead: Lead, msg: string, action: () => void) => {
    const prevStatus = lead.status;
    action();
    setToast({
      msg,
      undo: prevStatus === "descartado" ? undefined : () => api.moveTo(lead.id, prevStatus as StageId),
    });
  };

  const move = (id: string, stage: StageId) => {
    const lead = leads.find((l) => l.id === id);
    if (!lead || lead.status === stage) return;
    const msg =
      stage === "fechado"
        ? `🎉 Venda fechada com ${primeiroNome(lead.nome)}! Está na aba Fechados`
        : `${primeiroNome(lead.nome)} → ${stageById(stage).nome}`;
    withUndo(lead, msg, () => api.moveTo(id, stage));
  };

  // Apaga de vez (lead errado, teste, duplicado). Descartar é outra coisa: mantém o histórico.
  const excluir = (lead: Lead) => {
    const suas = tarefas.filter((t) => t.leadId === lead.id);
    const junto = suas.length ? ` e ${suas.length === 1 ? "a tarefa dele" : `as ${suas.length} tarefas dele`}` : "";
    if (!confirm(`Excluir ${lead.nome}${junto}?\n\nO lead some do sistema e dos gráficos. Para só tirar do funil, use Descartar.`)) return;
    api.deleteLead(lead.id);
    setOpenId(null);
    setToast({ msg: `Lead excluído: ${lead.nome}`, undo: () => api.undeleteLead(lead, suas) });
  };

  // Chamou no WhatsApp: registra o contato (tira do lembrete)
  const contatar = (id: string) => {
    const lead = leads.find((l) => l.id === id);
    if (!lead) return;
    if (lead.contatadoEm) return api.markSeen(id);
    api.markContacted(id);
    if (lead.status === "novo") {
      setToast({ msg: `Contato com ${primeiroNome(lead.nome)} registrado`, undo: () => api.unmarkContacted(id) });
    }
  };

  // ----- Tarefas -----
  const taskUndo = (t: Task, msg: string, action: () => void) => {
    action();
    setToast({ msg, undo: () => api.restoreTask(t) });
  };
  const taskActions: TaskActions = {
    onComplete: (t) =>
      t.status === "feita"
        ? api.completeTask(t.id)
        : taskUndo(t, "✅ Tarefa executada", () => api.completeTask(t.id)),
    onPostpone: (t) => {
      const base = t.data < hoje ? hoje : t.data;
      const nova = new Date(Number(base.slice(0, 4)), Number(base.slice(5, 7)) - 1, Number(base.slice(8)) + 1);
      taskUndo(t, `Adiada para ${diaLabel(dateKey(nova.getTime()), hoje).toLowerCase()}`, () => api.postponeTask(t.id));
    },
    onEdit: (t) => setTaskDraft(t),
    onOpenLead: (id) => {
      setTaskDraft(null);
      open(id);
    },
  };
  const draftTask = taskDraft?.id ? tarefas.find((t) => t.id === taskDraft.id) : undefined;

  const empreendimentosFiltro = Array.from(new Set([...settings.empreendimentos, ...leads.map((l) => l.imovel)]));
  const faixasFiltro = Array.from(new Set([...settings.faixas, ...leads.map((l) => l.investimento)]));
  const telaDeLeads = view === "funil" || view === "descartados" || view === "fechados";
  const nome = settings.nomeCorretor || "Iago";
  const dataLonga = new Date(now).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

  const subtitulo =
    view === "inicio" ? (
      `O que precisa da sua atenção hoje, ${dataLonga}.`
    ) : view === "funil" ? (
      `${ativos.length} leads em andamento`
    ) : view === "descartados" ? (
      `${totalDescartados} leads fora do funil`
    ) : view === "fechados" ? (
      "Leads que já compraram — ficam fora do funil"
    ) : view === "tarefas" ? (
      tarefasHoje > 0 ? <span className="text-accent-ink">{tarefasHoje} para fazer hoje</span> : "Nada pendente para hoje"
    ) : view === "graficos" ? (
      `${leads.length} leads no total`
    ) : (
      "Ajustes gerais do sistema"
    );

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-4 pt-5 pb-5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-white">
          <IconWhatsApp width={24} height={24} />
        </span>
        <div className="min-w-0">
          <p className="text-[17px] leading-tight font-bold text-ink">Leads {nome}</p>
          <p className="truncate text-xs text-muted">Gestão de leads</p>
        </div>
      </div>
      <nav className="thin-scrollbar flex-1 space-y-5 overflow-y-auto px-3">
        {NAV_SECOES.map((sec) => (
          <div key={sec.titulo}>
            <p className="eyebrow px-2 pb-2">{sec.titulo}</p>
            <div className="space-y-1">
              {sec.itens.map((n) => {
                const on = n.id === view;
                const b = badges[n.id];
                return (
                  <button
                    key={n.id}
                    onClick={() => setView(n.id)}
                    aria-current={on ? "page" : undefined}
                    className={`flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition ${
                      on ? "bg-surface-2" : "hover:bg-surface"
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        on ? "bg-accent text-on-accent" : "bg-surface-2 text-muted"
                      }`}
                    >
                      <n.icon width={16} height={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm leading-tight font-semibold text-ink">{n.label}</span>
                      <span className="block truncate text-[11px] text-muted">{n.sub}</span>
                    </span>
                    {b && b.n > 0 && (
                      <span
                        className={`min-w-6 rounded-full px-1.5 py-0.5 text-center text-[11px] font-bold tabular-nums ${
                          b.destaque ? "bg-accent text-on-accent" : "text-muted"
                        }`}
                      >
                        {b.n}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="p-3">
        <button
          onClick={() => setView("config")}
          aria-current={view === "config" ? "page" : undefined}
          className={`flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition ${
            view === "config" ? "bg-surface-2" : "bg-surface hover:bg-surface-2"
          }`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-3 text-xs font-bold text-ink">
            {nome.slice(0, 2).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm leading-tight font-semibold text-ink">{nome}</span>
            <span className="block truncate text-[11px] text-muted">Corretor · configurações</span>
          </span>
          <IconMore width={18} height={18} className="text-muted" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh flex-col bg-panel md:flex-row md:gap-3 md:bg-bg md:p-3">
      {/* Menu lateral flutuante (computador/tablet) */}
      <aside className="hidden w-64 shrink-0 rounded-3xl bg-panel md:block">{sidebar}</aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col md:gap-3">
        {/* Barra do topo */}
        <div className="flex flex-wrap items-center gap-2 bg-panel px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 md:flex-nowrap md:rounded-2xl md:p-2">
          <div className={`no-scrollbar order-1 flex min-w-0 flex-1 md:order-none items-center gap-2 overflow-x-auto ${telaDeLeads ? "basis-full md:basis-auto" : ""}`}>
            {telaDeLeads &&
              ["", ...empreendimentosFiltro].map((e) => (
                <button key={e || "todos"} onClick={() => setImovel(e)} aria-pressed={imovel === e} className="pill shrink-0">
                  {e || "Todos"}
                </button>
              ))}
            {view === "graficos" &&
              PERIODOS.map((p) => (
                <button key={p.dias} onClick={() => setDias(p.dias)} aria-pressed={dias === p.dias} className="pill shrink-0">
                  Últimos {p.label}
                </button>
              ))}
            {!telaDeLeads && view !== "graficos" && (
              <span className="pill pointer-events-none shrink-0">{dataLonga.charAt(0).toUpperCase() + dataLonga.slice(1)}</span>
            )}
          </div>
          {telaDeLeads && (
            <>
              <select
                value={faixa}
                onChange={(e) => setFaixa(e.target.value)}
                aria-label="Faixa de investimento"
                className={`pill order-3 max-w-[42%] shrink-0 bg-transparent !pr-3 outline-none md:order-none md:max-w-none ${faixa ? "!border-accent" : "text-muted"}`}
              >
                <option value="">Investimento</option>
                {faixasFiltro.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
              <label className="relative order-2 min-w-0 flex-1 md:order-none md:w-60 md:flex-none">
                <IconSearch className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" width={16} height={16} />
                <input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar lead"
                  inputMode="search"
                  className="h-10 w-full rounded-full border border-line bg-transparent pr-9 pl-10 text-sm text-ink outline-none placeholder:text-muted focus:border-accent"
                />
                {busca && (
                  <button
                    onClick={() => setBusca("")}
                    aria-label="Limpar busca"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1 text-muted hover:text-ink"
                  >
                    <IconX width={15} height={15} />
                  </button>
                )}
              </label>
              {hasFilter && (
                <button
                  onClick={() => {
                    setBusca("");
                    setImovel("");
                    setFaixa("");
                  }}
                  className="order-3 shrink-0 px-2 text-sm font-semibold text-accent-ink hover:underline md:order-none"
                >
                  Limpar
                </button>
              )}
            </>
          )}
          <button
            onClick={() => updateSettings({ tema: settings.tema === "claro" ? "escuro" : "claro" })}
            aria-label={settings.tema === "claro" ? "Usar tema escuro" : "Usar tema claro"}
            className="pill order-4 h-10 w-10 shrink-0 !p-0 md:order-none"
          >
            {settings.tema === "claro" ? <IconMoon width={17} height={17} /> : <IconSun width={17} height={17} />}
          </button>
        </div>

        {/* Painel de conteúdo */}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-panel md:rounded-3xl">
          <header className="px-4 pt-4 pb-4 sm:px-6 md:pt-6">
            <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-ink sm:text-[32px]">
              {view === "inicio" ? `Olá, ${nome}` : atual.titulo}
            </h1>
            <p className="mt-1 text-sm text-muted sm:text-[15px]">{subtitulo}</p>
          </header>

          {saude && !saude.ok && (
            <div role="alert" className="mx-4 mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-danger-soft p-4 sm:mx-6">
              <div className="min-w-0 flex-1 basis-60 text-sm text-ink">
                <p className="font-semibold text-danger">Atenção: você pode não ser avisado de leads novos</p>
                {saude.problemas.map((p) => (
                  <p key={p} className="mt-0.5">{p}</p>
                ))}
              </div>
              {view !== "config" && (
                <button onClick={() => setView("config")} className="pill shrink-0">Abrir Configurações</button>
              )}
            </div>
          )}

          {view === "inicio" && <HomeView leads={leads} tarefas={tarefas} now={now} onGo={setView} />}

          {view === "funil" && (
            <NewLeadsReminder leads={semContato} now={now} mensagem={settings.mensagemWhatsApp} onOpen={open} onWhatsApp={contatar} />
          )}
          {view === "funil" && (
            <Board leads={ativos} now={now} onOpen={open} onMove={move} onWhatsApp={contatar} mensagem={settings.mensagemWhatsApp} />
          )}
          {view === "descartados" && (
            <DiscardedView
              leads={descartados}
              motivos={settings.motivos}
              onOpen={open}
              onRestore={(id) => {
                const l = leads.find((x) => x.id === id)!;
                api.restore(id);
                setToast({ msg: `${primeiroNome(l.nome)} voltou para ${stageById(l.etapaAntesDescarte ?? "novo").nome}` });
              }}
            />
          )}
          {view === "tarefas" && (
            <TasksView tarefas={tarefas} leads={leads} now={now} onNew={(data) => setTaskDraft({ data })} {...taskActions} />
          )}
          {view === "fechados" && (
            <ClosedView
              leads={fechados}
              onOpen={open}
              onReopen={(id) => {
                const l = leads.find((x) => x.id === id)!;
                withUndo(l, `${primeiroNome(l.nome)} voltou para Negociação`, () => api.moveTo(id, "negociacao"));
              }}
            />
          )}
          {view === "graficos" && <Charts leads={leads} now={now} settings={settings} dias={dias} />}
          {view === "config" && (
            <SettingsView
              settings={settings}
              onChange={updateSettings}
              saude={saude}
              onConferir={conferirAvisos}
              onTelegram={(t) => {
                aplicarTelegram(t);
                conferirAvisos();
              }}
              onSimulate={async () => {
                const l = api.simulateNew(settings);
                setToast({ msg: `🔔 Novo lead: ${l.nome} — tarefa de resposta criada para hoje` });
                if (settings.telegramAtivo) {
                  const r = await telegramNovoLead(l, settings.telegramChatId, settings.mensagemWhatsApp);
                  setToast({ msg: r.ok ? `🔔 ${primeiroNome(l.nome)} chegou — aviso enviado no Telegram` : `Lead criado, mas o Telegram falhou: ${r.erro}` });
                }
              }}
              onResetLeads={() => {
                api.reset();
                setToast({ msg: "Leads de teste restaurados" });
              }}
              onClearLeads={() => {
                api.limpar();
                setToast({ msg: "Tudo limpo. Os próximos leads que chegarem vão aparecer aqui." });
              }}
              onResetSettings={() => {
                resetSettings();
                setToast({ msg: "Configurações restauradas (o Telegram ficou como estava)" });
              }}
            />
          )}
        </main>
      </div>

      {/* Barra inferior (celular) */}
      <nav className="flex shrink-0 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] md:hidden">
        {[...NAV_MOBILE.map((id) => NAV.find((n) => n.id === id)!), null].map((n) => {
          const on = n ? n.id === view : menuAberto || !NAV_MOBILE.includes(view);
          const b = n ? badges[n.id] : undefined;
          return (
            <button
              key={n?.id ?? "menu"}
              onClick={() => (n ? setView(n.id) : setMenuAberto(true))}
              aria-current={n && on ? "page" : undefined}
              className={`flex flex-1 flex-col items-center gap-1 pt-2 pb-2 text-[11px] font-semibold ${on ? "text-ink" : "text-muted"}`}
            >
              <span className={`relative flex h-8 w-14 items-center justify-center rounded-full transition ${on ? "bg-accent-soft text-accent-ink" : ""}`}>
                {n ? <n.icon width={20} height={20} /> : <IconMore width={20} height={20} className="rotate-90" />}
                {b?.destaque && b.n > 0 && (
                  <span className="absolute -top-1 right-1.5 min-w-4 rounded-full bg-accent px-1 text-[10px] leading-4 font-bold text-on-accent">
                    {b.n}
                  </span>
                )}
              </span>
              {n ? n.curto : "Menu"}
            </button>
          );
        })}
      </nav>

      {/* Menu completo no celular */}
      {menuAberto && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="fade-in absolute inset-0 bg-[var(--overlay)]" onClick={() => setMenuAberto(false)} />
          <aside className="sheet-up absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-hidden rounded-t-3xl bg-panel pb-[env(safe-area-inset-bottom)]">
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-line" />
            {sidebar}
          </aside>
        </div>
      )}

      {openLead && (
        <LeadDetail
          lead={openLead}
          now={now}
          mensagem={settings.mensagemWhatsApp}
          onClose={() => setOpenId(null)}
          onApprove={() => {
            if (openLead.status === "descartado") return;
            const next = nextStage(openLead.status);
            if (next) move(openLead.id, next);
          }}
          onDiscard={() => setDiscardId(openLead.id)}
          onRestore={() => api.restore(openLead.id)}
          onDelete={() => excluir(openLead)}
          onMove={(s) => move(openLead.id, s)}
          onAddNote={(t) => api.addNote(openLead.id, t)}
          onRemoveNote={(n) => api.removeNote(openLead.id, n)}
          tarefas={tarefas.filter((t) => t.leadId === openLead.id)}
          hoje={hoje}
          taskActions={taskActions}
          onNewTask={() => setTaskDraft({ data: hoje, leadId: openLead.id })}
          onWhatsApp={() => contatar(openLead.id)}
        />
      )}

      {taskDraft && (
        <TaskModal
          key={taskDraft.id ?? "nova"}
          draft={draftTask ?? taskDraft}
          leads={leads}
          hoje={hoje}
          onClose={() => setTaskDraft(null)}
          onSave={(t) => {
            api.saveTask(t);
            setTaskDraft(null);
            setToast({ msg: t.id ? "Tarefa salva" : `Tarefa criada para ${diaLabel(t.data, hoje).toLowerCase()}` });
          }}
          onComplete={() => {
            if (draftTask) taskActions.onComplete(draftTask);
            setTaskDraft(null);
          }}
          onPostpone={() => {
            if (draftTask) taskActions.onPostpone(draftTask);
            setTaskDraft(null);
          }}
          onCancel={() => {
            if (draftTask) taskUndo(draftTask, "Tarefa cancelada", () => api.cancelTask(draftTask.id));
            setTaskDraft(null);
          }}
          onReopen={() => draftTask && api.reopenTask(draftTask.id)}
          onDelete={() => {
            if (draftTask) api.deleteTask(draftTask.id);
            setTaskDraft(null);
            setToast({ msg: "Tarefa excluída" });
          }}
        />
      )}

      {discardLead && (
        <DiscardModal
          nome={discardLead.nome}
          motivos={settings.motivos}
          onCancel={() => setDiscardId(null)}
          onConfirm={(motivo) => {
            withUndo(discardLead, `${primeiroNome(discardLead.nome)} descartado — ${motivo}`, () => api.discard(discardLead.id, motivo));
            setDiscardId(null);
            setOpenId(null);
          }}
        />
      )}

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-16 z-[60] flex justify-center p-4 md:bottom-0">
          <div className="toast-in pointer-events-auto flex max-w-md items-center gap-4 rounded-xl border border-line bg-surface-2 py-3 pr-3 pl-4 text-sm text-ink shadow-xl shadow-black/30">
            <span className="min-w-0 flex-1">{toast.msg}</span>
            {toast.undo && (
              <button
                onClick={() => {
                  toast.undo?.();
                  setToast(null);
                }}
                className="shrink-0 rounded-lg px-2 py-1 font-semibold text-accent-ink hover:bg-accent-soft"
              >
                Desfazer
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
