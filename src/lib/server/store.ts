// Onde os dados ficam guardados no servidor.
//   - Com DATABASE_URL (Neon/Postgres): tabelas leads, tarefas e config.
//   - Sem DATABASE_URL, só em desenvolvimento: arquivo .data/db.json no seu Mac.
// Cada lead/tarefa é guardado inteiro como JSON (jsonb), igual o painel usa.

import { neon } from "@neondatabase/serverless";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_SETTINGS, Lead, Saude, Settings, Task, tarefaNovoLead } from "@/lib/leads";

export type Dados = { leads: Lead[]; tarefas: Task[] };
// O tema é escolha de cada aparelho, não vai pro servidor
export type ConfigServidor = Partial<Omit<Settings, "tema">>;

// O destino dos avisos só muda por salvarTelegram. Assim, um aparelho com as
// configurações antigas abertas não grava o grupo errado por cima.
export type ConfigTelegram = Partial<Pick<Settings, "telegramAtivo" | "telegramChatId">>;
const soTelegram = (c: ConfigServidor | null): ConfigTelegram => ({
  ...(c?.telegramAtivo !== undefined && { telegramAtivo: c.telegramAtivo }),
  ...(c?.telegramChatId !== undefined && { telegramChatId: c.telegramChatId }),
});

export type Mudancas = {
  leads?: Lead[];
  tarefas?: Task[];
  removerLeads?: string[];
  removerTarefas?: string[];
};

interface Backend {
  carregar(): Promise<Dados>;
  aplicar(m: Mudancas): Promise<void>;
  substituir(d: Dados): Promise<void>;
  inserirSeNovo(lead: Lead, tarefa: Task): Promise<boolean>;
  lerConfig(): Promise<ConfigServidor | null>;
  salvarConfig(c: ConfigServidor): Promise<void>;
  salvarTelegram(t: ConfigTelegram): Promise<void>;
  lerSaude(): Promise<Saude | null>;
  salvarSaude(s: Saude): Promise<void>;
}

// ---------- Postgres (Neon) ----------

function postgres(url: string): Backend {
  const sql = neon(url);
  let pronto: Promise<unknown> | null = null;
  const garantirTabelas = () =>
    (pronto ??= sql.transaction([
      sql`CREATE TABLE IF NOT EXISTS leads (id text PRIMARY KEY, dados jsonb NOT NULL, entrada bigint NOT NULL, atualizado timestamptz NOT NULL DEFAULT now())`,
      sql`CREATE TABLE IF NOT EXISTS tarefas (id text PRIMARY KEY, dados jsonb NOT NULL, atualizado timestamptz NOT NULL DEFAULT now())`,
      sql`CREATE TABLE IF NOT EXISTS config (chave text PRIMARY KEY, valor jsonb NOT NULL)`,
    ]).catch((e) => {
      pronto = null;
      throw e;
    }));

  const upsertLeads = (leads: Lead[]) =>
    sql`INSERT INTO leads (id, dados, entrada)
        SELECT e->>'id', e, (e->>'entrada')::bigint FROM jsonb_array_elements(${JSON.stringify(leads)}::jsonb) e
        ON CONFLICT (id) DO UPDATE SET dados = excluded.dados, entrada = excluded.entrada, atualizado = now()`;
  const upsertTarefas = (tarefas: Task[]) =>
    sql`INSERT INTO tarefas (id, dados)
        SELECT e->>'id', e FROM jsonb_array_elements(${JSON.stringify(tarefas)}::jsonb) e
        ON CONFLICT (id) DO UPDATE SET dados = excluded.dados, atualizado = now()`;

  const lerChave = async (chave: string) => {
    await garantirTabelas();
    const r = await sql`SELECT valor FROM config WHERE chave = ${chave}`;
    return r.length ? r[0].valor : null;
  };
  const gravarChave = async (chave: string, valor: object) => {
    await garantirTabelas();
    await sql`INSERT INTO config (chave, valor) VALUES (${chave}, ${JSON.stringify(valor)}::jsonb)
              ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor`;
  };
  const lerConfig = async () => (await lerChave("settings")) as ConfigServidor | null;

  return {
    async carregar() {
      await garantirTabelas();
      const [l, t] = await sql.transaction([
        sql`SELECT dados FROM leads ORDER BY entrada DESC`,
        sql`SELECT dados FROM tarefas ORDER BY (dados->>'criadaEm')::bigint DESC NULLS LAST, id`,
      ]);
      return { leads: l.map((r) => r.dados as Lead), tarefas: t.map((r) => r.dados as Task) };
    },
    async aplicar(m) {
      await garantirTabelas();
      const q = [];
      if (m.leads?.length) q.push(upsertLeads(m.leads));
      if (m.tarefas?.length) q.push(upsertTarefas(m.tarefas));
      if (m.removerLeads?.length) q.push(sql`DELETE FROM leads WHERE id = ANY(${m.removerLeads})`);
      if (m.removerTarefas?.length) q.push(sql`DELETE FROM tarefas WHERE id = ANY(${m.removerTarefas})`);
      if (q.length) await sql.transaction(q);
    },
    async substituir(d) {
      await garantirTabelas();
      await sql.transaction([
        sql`DELETE FROM leads`,
        sql`DELETE FROM tarefas`,
        ...(d.leads.length ? [upsertLeads(d.leads)] : []),
        ...(d.tarefas.length ? [upsertTarefas(d.tarefas)] : []),
      ]);
    },
    async inserirSeNovo(lead, tarefa) {
      await garantirTabelas();
      const r = await sql`INSERT INTO leads (id, dados, entrada) VALUES (${lead.id}, ${JSON.stringify(lead)}::jsonb, ${lead.entrada})
                          ON CONFLICT (id) DO NOTHING RETURNING id`;
      if (!r.length) return false;
      await upsertTarefas([tarefa]);
      return true;
    },
    lerConfig,
    salvarConfig: async (c) => gravarChave("settings", { ...c, ...soTelegram(await lerConfig()) }),
    salvarTelegram: async (t) => gravarChave("settings", { ...(await lerConfig()), ...t }),
    lerSaude: async () => (await lerChave("saude")) as Saude | null,
    salvarSaude: (s) => gravarChave("saude", s),
  };
}

// ---------- Arquivo local (só desenvolvimento) ----------

function arquivo(): Backend {
  const ARQ = path.join(process.cwd(), ".data", "db.json");
  type Arq = Dados & { config: ConfigServidor | null; saude?: Saude | null };
  let fila: Promise<unknown> = Promise.resolve();

  const ler = async (): Promise<Arq> => {
    try {
      return { leads: [], tarefas: [], config: null, ...JSON.parse(await readFile(ARQ, "utf8")) };
    } catch {
      return { leads: [], tarefas: [], config: null };
    }
  };
  // Uma escrita por vez, pra duas requisições seguidas não se atropelarem
  const mudar = <T,>(fn: (a: Arq) => T | Promise<T>): Promise<T> => {
    const t = fila.then(async () => {
      const a = await ler();
      const r = await fn(a);
      await mkdir(path.dirname(ARQ), { recursive: true });
      await writeFile(`${ARQ}.tmp`, JSON.stringify(a));
      await rename(`${ARQ}.tmp`, ARQ);
      return r;
    });
    fila = t.catch(() => undefined);
    return t;
  };
  const porId = <T extends { id: string }>(lista: T[], novos: T[] = [], remover: string[] = []) => {
    const m = new Map(lista.map((x) => [x.id, x]));
    for (const n of novos) m.set(n.id, n);
    for (const id of remover) m.delete(id);
    return [...m.values()];
  };

  return {
    async carregar() {
      await fila;
      const a = await ler();
      return { leads: [...a.leads].sort((x, y) => y.entrada - x.entrada), tarefas: a.tarefas };
    },
    aplicar: (m) =>
      mudar((a) => {
        a.leads = porId(a.leads, m.leads, m.removerLeads);
        a.tarefas = porId(a.tarefas, m.tarefas, m.removerTarefas);
      }),
    substituir: (d) =>
      mudar((a) => {
        a.leads = d.leads;
        a.tarefas = d.tarefas;
      }),
    inserirSeNovo: (lead, tarefa) =>
      mudar((a) => {
        if (a.leads.some((l) => l.id === lead.id)) return false;
        a.leads.unshift(lead);
        a.tarefas.unshift(tarefa);
        return true;
      }),
    async lerConfig() {
      await fila;
      return (await ler()).config;
    },
    salvarConfig: (c) =>
      mudar((a) => {
        a.config = { ...c, ...soTelegram(a.config) };
      }),
    salvarTelegram: (t) =>
      mudar((a) => {
        a.config = { ...a.config, ...t };
      }),
    async lerSaude() {
      await fila;
      return (await ler()).saude ?? null;
    },
    salvarSaude: (s) =>
      mudar((a) => {
        a.saude = s;
      }),
  };
}

// ---------- Escolha do backend ----------

let backend: Backend | null = null;

export function store(): Backend {
  if (backend) return backend;
  const url = process.env.DATABASE_URL?.trim();
  if (url) backend = postgres(url);
  else if (process.env.NODE_ENV !== "production") backend = arquivo();
  else throw new Error("DATABASE_URL não configurado.");
  return backend;
}

export const usandoBanco = () => Boolean(process.env.DATABASE_URL?.trim());

// Configurações efetivas no servidor (o que foi salvo pelo painel por cima do padrão)
export async function configEfetiva(): Promise<{ salva: boolean; cfg: Settings }> {
  const c = await store().lerConfig();
  return { salva: Boolean(c), cfg: { ...DEFAULT_SETTINGS, ...(c ?? {}) } };
}

// Lead real chegando (webhook): entra no funil com a tarefa de resposta
export async function receberLead(lead: Lead) {
  return store().inserirSeNovo(lead, tarefaNovoLead(lead, Date.now()));
}
