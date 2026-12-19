"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Lead,
  Settings,
  StageId,
  Task,
  addDays,
  dateKey,
  nextStage,
  randomLead,
  seedLeads,
  seedTarefas,
  tarefaNovoLead,
  uid,
} from "./leads";

// Antes os dados ficavam só no navegador; agora o servidor é quem guarda.
// Essa chave só é lida uma vez, pra levar pro servidor o que já existia aqui.
const KEY = "leads-iago:v4";

type Data = { leads: Lead[]; tarefas: Task[] };
type Mudancas = { leads?: Lead[]; tarefas?: Task[]; removerLeads?: string[]; removerTarefas?: string[] };
type Resposta = { ok: boolean; erro?: string; leads?: Lead[]; tarefas?: Task[] };

function seed(): Data {
  const now = Date.now();
  const leads = seedLeads(now);
  return { leads, tarefas: seedTarefas(leads, now) };
}

async function chamar(body: object): Promise<Resposta> {
  try {
    const res = await fetch("/api/dados", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.status === 401) {
      // recarrega a página inteira: o login fica fora do painel
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      location.href = "/login";
      return { ok: false, erro: "Sessão expirada." };
    }
    return (await res.json()) as Resposta;
  } catch {
    return { ok: false, erro: "Sem conexão com o servidor." };
  }
}

// Compara dois valores ignorando a ordem das chaves (o banco reordena o JSON)
function igual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a).filter((k) => (a as Record<string, unknown>)[k] !== undefined);
  const kb = Object.keys(b).filter((k) => (b as Record<string, unknown>)[k] !== undefined);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => igual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

// O que mudou entre dois estados. As ações sempre criam objetos novos só pro que
// mudou, então comparar a referência basta.
function diferenca(antes: Data, depois: Data): Mudancas {
  const la = new Map(antes.leads.map((l) => [l.id, l]));
  const ta = new Map(antes.tarefas.map((t) => [t.id, t]));
  const ld = new Set(depois.leads.map((l) => l.id));
  const td = new Set(depois.tarefas.map((t) => t.id));
  return {
    leads: depois.leads.filter((l) => la.get(l.id) !== l),
    tarefas: depois.tarefas.filter((t) => ta.get(t.id) !== t),
    removerLeads: antes.leads.filter((l) => !ld.has(l.id)).map((l) => l.id),
    removerTarefas: antes.tarefas.filter((t) => !td.has(t.id)).map((t) => t.id),
  };
}
const vazio = (m: Mudancas) =>
  !m.leads?.length && !m.tarefas?.length && !m.removerLeads?.length && !m.removerTarefas?.length;

// Junta o que veio do servidor mantendo os objetos que não mudaram (evita redesenhar à toa)
function mesclar(atual: Data, servidor: Data): Data {
  const la = new Map(atual.leads.map((l) => [l.id, l]));
  const ta = new Map(atual.tarefas.map((t) => [t.id, t]));
  return {
    leads: servidor.leads.map((l) => (igual(la.get(l.id), l) ? la.get(l.id)! : l)),
    tarefas: servidor.tarefas.map((t) => (igual(ta.get(t.id), t) ? ta.get(t.id)! : t)),
  };
}

export function useLeads({ onNovos }: { onNovos?: (leads: Lead[]) => void } = {}) {
  const [data, setData] = useState<Data | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const enviado = useRef<Data | null>(null); // último estado já mandado pro servidor
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const pendentes = useRef(0);
  const sujo = useRef(false); // alguma gravação falhou: reenvia tudo
  const geracao = useRef(0); // muda a cada alteração local
  const onNovosRef = useRef(onNovos);
  useEffect(() => {
    onNovosRef.current = onNovos;
  });

  const enviar = useCallback((body: object) => {
    pendentes.current++;
    const t = fila.current
      .then(() => chamar(body))
      .then((r) => {
        if (!r.ok) throw new Error(r.erro);
        setErro(null);
      })
      .catch((e: Error) => {
        sujo.current = true;
        setErro(e.message || "Não consegui salvar.");
      })
      .finally(() => pendentes.current--);
    fila.current = t;
    return t;
  }, []);

  // Carrega do servidor (e, na primeira vez, leva o que estava salvo neste navegador)
  useEffect(() => {
    let cancelado = false;
    (async () => {
      const r = await chamar({ acao: "carregar" });
      if (cancelado) return;
      if (!r.ok) return setErro(r.erro ?? "Não consegui carregar os dados.");
      let d: Data = { leads: r.leads ?? [], tarefas: r.tarefas ?? [] };
      if (!d.leads.length && !d.tarefas.length) {
        try {
          const raw = localStorage.getItem(KEY);
          if (raw) {
            d = JSON.parse(raw) as Data;
            enviar({ acao: "substituir", ...d });
            localStorage.setItem(`${KEY}:backup`, raw);
            localStorage.removeItem(KEY);
          }
        } catch {}
      }
      enviado.current = d;
      setData(d);
    })();
    return () => {
      cancelado = true;
    };
  }, [enviar]);

  // Cada alteração local vai pro servidor (só o que mudou)
  useEffect(() => {
    if (!data) return;
    const antes = enviado.current;
    enviado.current = data;
    if (!antes || antes === data) return;
    const m = diferenca(antes, data);
    if (vazio(m)) return;
    geracao.current++;
    enviar({ acao: "salvar", ...m });
  }, [data, enviar]);

  // Puxa novidades do servidor (lead do Meta, mudança feita no celular...) a cada 15s
  const carregado = data !== null;
  useEffect(() => {
    if (!carregado) return;
    let parado = false;
    const puxar = async () => {
      if (document.visibilityState === "hidden" || pendentes.current) return;
      if (sujo.current && enviado.current) {
        // reenvia tudo o que está na tela (sem apagar nada) depois de uma falha
        sujo.current = false;
        await enviar({ acao: "salvar", leads: enviado.current.leads, tarefas: enviado.current.tarefas });
        return;
      }
      const g = geracao.current;
      const r = await chamar({ acao: "carregar" });
      if (parado || !r.ok || !enviado.current) return;
      if (g !== geracao.current || pendentes.current || sujo.current) return; // mexeram enquanto buscava
      const servidor: Data = { leads: r.leads ?? [], tarefas: r.tarefas ?? [] };
      const atual = enviado.current;
      const junto = mesclar(atual, servidor);
      const mudou =
        junto.leads.length !== atual.leads.length ||
        junto.tarefas.length !== atual.tarefas.length ||
        junto.leads.some((l, i) => l !== atual.leads[i]) ||
        junto.tarefas.some((t, i) => t !== atual.tarefas[i]);
      if (!mudou) return;
      const ids = new Set(atual.leads.map((l) => l.id));
      const novos = junto.leads.filter((l) => !ids.has(l.id));
      enviado.current = junto;
      setData(junto);
      if (novos.length) onNovosRef.current?.(novos);
    };
    const t = setInterval(puxar, 15000);
    document.addEventListener("visibilitychange", puxar);
    return () => {
      parado = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", puxar);
    };
  }, [carregado, enviar]);

  const substituir = (d: Data) => {
    geracao.current++;
    enviado.current = d;
    setData(d);
    enviar({ acao: "substituir", ...d });
  };

  const update = useCallback((id: string, fn: (l: Lead) => Lead) => {
    setData((d) => d && { ...d, leads: d.leads.map((l) => (l.id === id ? fn(l) : l)) });
  }, []);

  const updateTask = useCallback((id: string, fn: (t: Task) => Task) => {
    setData((d) => d && { ...d, tarefas: d.tarefas.map((t) => (t.id === id ? fn(t) : t)) });
  }, []);

  const setStage = (l: Lead, stage: StageId): Lead => ({
    ...l,
    status: stage,
    motivoDescarte: undefined,
    descartadoEm: undefined,
    fechadoEm: stage === "fechado" ? (l.fechadoEm ?? Date.now()) : undefined,
  });

  return {
    leads: data?.leads ?? null,
    tarefas: data?.tarefas ?? null,
    erro,

    // ----- Leads -----
    moveTo: (id: string, stage: StageId) => update(id, (l) => setStage(l, stage)),
    approve: (id: string) =>
      update(id, (l) => {
        if (l.status === "descartado") return l;
        const next = nextStage(l.status);
        return next ? setStage(l, next) : l;
      }),
    discard: (id: string, motivo: string) =>
      update(id, (l) => ({
        ...l,
        etapaAntesDescarte: l.status === "descartado" ? l.etapaAntesDescarte : l.status,
        status: "descartado",
        motivoDescarte: motivo,
        descartadoEm: Date.now(),
      })),
    restore: (id: string) => update(id, (l) => setStage(l, l.etapaAntesDescarte ?? "novo")),
    markContacted: (id: string) =>
      update(id, (l) => ({ ...l, novo: false, contatadoEm: l.contatadoEm ?? Date.now() })),
    unmarkContacted: (id: string) => update(id, (l) => ({ ...l, contatadoEm: undefined })),
    markSeen: (id: string) => update(id, (l) => (l.novo ? { ...l, novo: false } : l)),
    addNote: (id: string, text: string) =>
      update(id, (l) => ({ ...l, notas: [...l.notas, { id: uid(), text, at: Date.now() }] })),
    removeNote: (id: string, noteId: string) =>
      update(id, (l) => ({ ...l, notas: l.notas.filter((n) => n.id !== noteId) })),

    // Apaga de vez o lead e as tarefas dele (diferente de descartar, que mantém o histórico)
    deleteLead: (id: string) =>
      setData(
        (d) => d && { leads: d.leads.filter((l) => l.id !== id), tarefas: d.tarefas.filter((t) => t.leadId !== id) },
      ),
    undeleteLead: (lead: Lead, tarefas: Task[]) =>
      setData((d) => {
        if (!d || d.leads.some((l) => l.id === lead.id)) return d;
        return {
          leads: [...d.leads, lead].sort((a, b) => b.entrada - a.entrada),
          tarefas: [...d.tarefas, ...tarefas],
        };
      }),

    // Lead novo chegando: entra no funil e já cria a tarefa do dia
    simulateNew: (settings: Settings) => {
      const now = Date.now();
      const lead = randomLead(now, settings);
      setData((d) => d && { leads: [lead, ...d.leads], tarefas: [tarefaNovoLead(lead, now), ...d.tarefas] });
      return lead;
    },

    // ----- Tarefas -----
    saveTask: (task: Omit<Task, "id" | "criadaEm" | "adiamentos" | "status"> & Partial<Task>) =>
      setData((d) => {
        if (!d) return d;
        if (task.id && d.tarefas.some((t) => t.id === task.id)) {
          return { ...d, tarefas: d.tarefas.map((t) => (t.id === task.id ? { ...t, ...task } : t)) };
        }
        const nova: Task = { status: "pendente", adiamentos: 0, ...task, id: uid(), criadaEm: Date.now() };
        return { ...d, tarefas: [...d.tarefas, nova] };
      }),
    completeTask: (id: string) =>
      updateTask(id, (t) =>
        t.status === "feita"
          ? { ...t, status: "pendente", concluidaEm: undefined }
          : { ...t, status: "feita", concluidaEm: Date.now() },
      ),
    postponeTask: (id: string, dias = 1) =>
      updateTask(id, (t) => {
        // adia a partir de hoje se a tarefa estiver atrasada
        const hoje = dateKey(Date.now());
        const base = t.data < hoje ? hoje : t.data;
        return { ...t, data: addDays(base, dias), adiamentos: t.adiamentos + 1, status: "pendente" };
      }),
    cancelTask: (id: string) => updateTask(id, (t) => ({ ...t, status: "cancelada" })),
    reopenTask: (id: string) => updateTask(id, (t) => ({ ...t, status: "pendente", concluidaEm: undefined })),
    deleteTask: (id: string) => setData((d) => d && { ...d, tarefas: d.tarefas.filter((t) => t.id !== id) }),
    restoreTask: (task: Task) =>
      setData((d) => d && { ...d, tarefas: d.tarefas.map((t) => (t.id === task.id ? task : t)) }),

    reset: () => substituir(seed()), // volta aos leads de teste
    limpar: () => substituir({ leads: [], tarefas: [] }), // começa do zero (uso real)
  };
}

export type LeadsApi = ReturnType<typeof useLeads>;
