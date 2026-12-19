// Integração com o Meta Lead Ads (formulário instantâneo).
// O Meta avisa por webhook só o id do lead; aqui conferimos a assinatura,
// buscamos as respostas na Graph API e transformamos num Lead do painel.

import { createHmac, timingSafeEqual } from "node:crypto";
import { DEFAULT_SETTINGS, Lead, Note, uid } from "@/lib/leads";

export type CampoMeta = { name: string; values: string[] };

export type LeadMeta = {
  id: string;
  created_time?: string;
  field_data: CampoMeta[];
  form_id?: string;
  ad_name?: string;
  campaign_name?: string;
  platform?: string; // "fb" | "ig"
};

export const metaEnv = () => ({
  verifyToken: process.env.META_VERIFY_TOKEN?.trim() || "",
  appSecret: process.env.META_APP_SECRET?.trim() || "",
  pageToken: process.env.META_PAGE_TOKEN?.trim() || "",
  versao: process.env.META_GRAPH_VERSION?.trim() || "v23.0",
});

// O Meta assina o corpo com o App Secret: header X-Hub-Signature-256 = "sha256=<hex>"
export function assinaturaValida(corpo: string, header: string | null, segredo: string) {
  if (!header?.startsWith("sha256=")) return false;
  const esperado = createHmac("sha256", segredo).update(corpo, "utf8").digest();
  const recebido = Buffer.from(header.slice(7), "hex");
  return recebido.length === esperado.length && timingSafeEqual(recebido, esperado);
}

export async function buscarLeadMeta(leadgenId: string): Promise<LeadMeta> {
  const { pageToken, versao } = metaEnv();
  if (!pageToken) throw new Error("Falta o META_PAGE_TOKEN no .env.local.");
  if (!/^\d{5,30}$/.test(leadgenId)) throw new Error("leadgen_id inválido.");
  const url = new URL(`https://graph.facebook.com/${versao}/${leadgenId}`);
  url.searchParams.set("fields", "created_time,field_data,form_id,ad_name,campaign_name,platform");
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${pageToken}` },
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.field_data) {
    throw new Error(`Graph API: ${data?.error?.message ?? `HTTP ${res.status}`}`);
  }
  return data as LeadMeta;
}

// ---------- Conversão das respostas pro formato do painel ----------

const normalizar = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Respostas de múltipla escolha às vezes vêm como "r$_600_mil_a_1_mi"
const limpar = (s: string) => s.replace(/_/g, " ").replace(/\s+/g, " ").trim();

function formatarTelefone(bruto: string) {
  const d = bruto.replace(/\D/g, "");
  if (d.length < 8) return "Não informado"; // ex.: lead de teste do Meta
  const semPais = !bruto.trim().startsWith("+") && (d.length === 10 || d.length === 11);
  const br = semPais ? `55${d}` : d;
  if (br.length === 13 && br.startsWith("55")) {
    return `+55 ${br.slice(2, 4)} ${br.slice(4, 9)}-${br.slice(9)}`;
  }
  if (br.length === 12 && br.startsWith("55")) {
    return `+55 ${br.slice(2, 4)} ${br.slice(4, 8)}-${br.slice(8)}`;
  }
  return bruto.trim().startsWith("+") ? bruto.trim() : `+${d}`;
}

// Tenta casar o texto com uma das opções cadastradas (ignorando acento, R$, pontuação)
// parcial: aceita só um pedaço da opção ("Epic" → "Epic Barra"). Não serve pra faixa de valor.
function casar(texto: string, opcoes: string[], parcial = false) {
  const t = normalizar(texto).replace(/\br\b/g, "").replace(/\s+/g, " ").trim();
  if (!t) return undefined;
  return opcoes.find((o) => {
    const n = normalizar(o).replace(/\br\b/g, "").replace(/\s+/g, " ").trim();
    return n === t || t.includes(n) || (parcial && n.includes(t));
  });
}

type Papel = "nome" | "primeiro" | "sobrenome" | "telefone" | "investimento" | "imovel" | "email";

function papelDoCampo(nome: string): Papel | null {
  const n = normalizar(nome);
  if (n === "full name" || n === "nome completo" || n === "nome") return "nome";
  if (n === "first name") return "primeiro";
  if (n === "last name") return "sobrenome";
  if (n === "email" || n.includes("e mail")) return "email";
  if (n.includes("phone") || n.includes("telefone") || n.includes("celular") || n.includes("whatsapp")) return "telefone";
  if (n.includes("invest") || n.includes("faixa") || n.includes("orcamento") || n.includes("valor")) return "investimento";
  if (n.includes("imovel") || n.includes("empreendimento") || n.includes("projeto") || n.includes("interesse")) return "imovel";
  if (n.includes("nome")) return "nome";
  return null;
}

export function converterLeadMeta(m: LeadMeta, opcoes = DEFAULT_SETTINGS): Lead {
  const campos: Partial<Record<Papel, string>> = {};
  const extras: string[] = [];

  for (const c of m.field_data ?? []) {
    const papel = papelDoCampo(c.name);
    const bruto = (c.values ?? []).join(", ");
    const valor = papel === "email" ? bruto.trim() : limpar(bruto); // e-mail pode ter "_"
    if (!valor) continue;
    if (papel && !campos[papel]) campos[papel] = valor;
    else extras.push(`${limpar(c.name).replace(/\?$/, "")}: ${valor}`);
  }

  const nome = campos.nome || [campos.primeiro, campos.sobrenome].filter(Boolean).join(" ") || "Sem nome";
  const investimento = campos.investimento ? casar(campos.investimento, opcoes.faixas) ?? campos.investimento : "Não informado";

  // Empreendimento: resposta do formulário; se não tiver, procura no nome do anúncio/campanha
  const pistas = [campos.imovel, m.ad_name, m.campaign_name].filter(Boolean) as string[];
  const imovel =
    pistas.map((p) => casar(p, opcoes.empreendimentos, true) ?? opcoes.empreendimentos.find((e) => normalizar(p).includes(normalizar(e)))).find(Boolean) ??
    campos.imovel ??
    "Não informado";

  const rede = m.platform === "ig" ? "Instagram" : m.platform === "fb" ? "Facebook" : "Meta";
  const origem = `${m.ad_name || m.campaign_name || `Anúncio ${imovel}`} — Formulário ${rede}`;

  const entrada = m.created_time ? Date.parse(m.created_time) || Date.now() : Date.now();
  if (campos.email) extras.unshift(`E-mail: ${campos.email}`);
  const notas: Note[] = extras.length
    ? [{ id: uid(), text: `Respostas do formulário:\n${extras.join("\n")}`, at: entrada }]
    : [];

  return {
    id: `meta_${m.id}`,
    nome,
    telefone: campos.telefone ? formatarTelefone(campos.telefone) : "Não informado",
    investimento,
    imovel,
    origem,
    entrada,
    status: "novo",
    notas,
    novo: true,
  };
}
