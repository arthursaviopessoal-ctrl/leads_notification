// Entrada de leads vindos do Make (cenário: Facebook Lead Ads → HTTP).
//
// Proteção: cabeçalho "x-api-key" igual à variável MAKE_API_KEY.
// Corpo: formulário (x-www-form-urlencoded) ou JSON, com um campo por informação.
//   id, criado_em, anuncio, campanha, plataforma  → dados do anúncio (opcionais)
//   nome, telefone, email, investimento, imovel   → dados do lead
//   qualquer outro campo vira uma linha na nota do lead

import { createHash, timingSafeEqual } from "node:crypto";
import type { CampoMeta, LeadMeta } from "@/lib/server/meta";
import { processarLead } from "@/lib/server/receber";

const erro = (msg: string, status: number) => Response.json({ ok: false, erro: msg }, { status });
const hash = (s: string) => createHash("sha256").update(s).digest();

// Nomes aceitos para os dados do anúncio
const DADOS = {
  id: ["id", "lead_id", "leadgen_id"],
  criado: ["criado_em", "created_time"],
  anuncio: ["anuncio", "ad_name"],
  campanha: ["campanha", "campaign_name"],
  plataforma: ["plataforma", "platform"],
};

function plataforma(p: string) {
  const s = p.toLowerCase();
  if (s === "ig" || s.includes("instagram")) return "ig";
  if (s === "fb" || s.includes("facebook")) return "fb";
  return undefined;
}

// Só aceita data ISO ou timestamp; outros formatos são ambíguos e viram "agora"
function dataIso(v: string) {
  const ms = /^\d{10}$/.test(v) ? Number(v) * 1000 : /^\d{13}$/.test(v) ? Number(v) : /^\d{4}-\d{2}-\d{2}T/.test(v) ? Date.parse(v) : NaN;
  return Number.isNaN(ms) ? undefined : new Date(Math.min(ms, Date.now())).toISOString();
}

async function lerCampos(request: Request): Promise<Map<string, string>> {
  const tipo = request.headers.get("content-type") ?? "";
  const pares: [string, unknown][] = tipo.includes("json")
    ? Object.entries((await request.json()) as object)
    : [...(await request.formData()).entries()];
  return new Map(
    pares
      .filter(([, v]) => v !== null && v !== undefined)
      .map(([k, v]) => [k.trim(), (Array.isArray(v) ? v.join(", ") : typeof v === "object" ? JSON.stringify(v) : String(v)).trim()]),
  );
}

export async function POST(request: Request) {
  const chave = process.env.MAKE_API_KEY?.trim();
  if (!chave) return erro("MAKE_API_KEY não configurada no servidor.", 503);
  if (!timingSafeEqual(hash(request.headers.get("x-api-key")?.trim() ?? ""), hash(chave))) return erro("Chave inválida.", 401);

  let campos: Map<string, string>;
  try {
    campos = await lerCampos(request);
  } catch {
    return erro("Não consegui ler o corpo. Envie como formulário ou JSON.", 400);
  }

  const pegar = (nomes: string[]) => {
    let valor = "";
    for (const n of nomes) {
      valor ||= campos.get(n) ?? "";
      campos.delete(n);
    }
    return valor;
  };
  const id = pegar(DADOS.id).replace(/[^A-Za-z0-9_-]/g, "");
  const criado = dataIso(pegar(DADOS.criado));
  const anuncio = pegar(DADOS.anuncio);
  const campanha = pegar(DADOS.campanha);
  const rede = plataforma(pegar(DADOS.plataforma));

  const field_data: CampoMeta[] = [...campos].filter(([, v]) => v).map(([name, v]) => ({ name, values: [v] }));
  if (!field_data.length) return erro("Nenhum dado do lead chegou. Confira os campos mapeados no Make.", 400);

  const meta: LeadMeta = {
    // Sem id, o mesmo conteúdo no mesmo dia conta como o mesmo lead
    id: id || hash(JSON.stringify(field_data) + (criado ?? new Date().toISOString().slice(0, 10))).toString("hex").slice(0, 20),
    created_time: criado,
    field_data,
    ad_name: anuncio || undefined,
    campaign_name: campanha || undefined,
    platform: rede,
  };

  try {
    return Response.json({ ok: true, ...(await processarLead(meta)) });
  } catch (e) {
    console.error("[make]", e);
    return erro("Não consegui salvar o lead.", 500);
  }
}
