// Leitura e gravação dos leads, tarefas e configurações do painel.
// Protegida pelo login (src/proxy.ts).

import { Lead, Task } from "@/lib/leads";
import { ConfigServidor, Mudancas, store, usandoBanco } from "@/lib/server/store";

type Body =
  | { acao: "carregar" }
  | ({ acao: "salvar" } & Mudancas)
  | { acao: "substituir"; leads: Lead[]; tarefas: Task[] }
  | { acao: "config" }
  | { acao: "salvarConfig"; config: ConfigServidor };

const ok = (extra: object = {}) => Response.json({ ok: true, ...extra });
const erro = (msg: string, status = 400) => Response.json({ ok: false, erro: msg }, { status });

const lista = (x: unknown) => Array.isArray(x) && x.every((i) => i && typeof i === "object" && typeof i.id === "string");
const ids = (x: unknown) => x === undefined || (Array.isArray(x) && x.every((i) => typeof i === "string"));

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return erro("Requisição inválida.");
  }

  try {
    const s = store();
    switch (body.acao) {
      case "carregar":
        return ok({ ...(await s.carregar()), banco: usandoBanco() });

      case "salvar": {
        const { leads = [], tarefas = [], removerLeads, removerTarefas } = body;
        if (!lista(leads) || !lista(tarefas) || !ids(removerLeads) || !ids(removerTarefas)) return erro("Dados inválidos.");
        await s.aplicar({ leads, tarefas, removerLeads, removerTarefas });
        return ok();
      }

      case "substituir":
        if (!lista(body.leads) || !lista(body.tarefas)) return erro("Dados inválidos.");
        await s.substituir({ leads: body.leads, tarefas: body.tarefas });
        return ok();

      case "config":
        return ok({ config: await s.lerConfig() });

      case "salvarConfig": {
        if (!body.config || typeof body.config !== "object") return erro("Dados inválidos.");
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { tema, ...resto } = body.config as ConfigServidor & { tema?: string };
        await s.salvarConfig(resto);
        return ok();
      }
    }
    return erro("Ação desconhecida.");
  } catch (e) {
    console.error("[dados]", e);
    return erro(e instanceof Error ? e.message : "Erro no servidor.", 500);
  }
}
