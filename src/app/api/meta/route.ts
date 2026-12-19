// Webhook do Meta Lead Ads.
//
// GET  → o Meta chama uma vez, ao cadastrar o webhook, pra conferir o META_VERIFY_TOKEN.
// POST → o Meta chama a cada lead novo, mandando só o leadgen_id.
//        Conferimos a assinatura, buscamos as respostas, guardamos e avisamos no Telegram.
//
// Variáveis no .env.local (depois, na Vercel):
//   META_VERIFY_TOKEN   uma senha que você inventa e repete no painel do Meta
//   META_APP_SECRET     "Chave secreta do app" (Configurações do app → Básico)
//   META_PAGE_TOKEN     token de acesso da Página, de longa duração
//   META_GRAPH_VERSION  opcional (padrão v23.0)

import { assinaturaValida, buscarLeadMeta, LeadMeta, metaEnv } from "@/lib/server/meta";
import { processarLead } from "@/lib/server/receber";

const dev = process.env.NODE_ENV === "development";

export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const { verifyToken } = metaEnv();
  if (verifyToken && p.get("hub.mode") === "subscribe" && p.get("hub.verify_token") === verifyToken) {
    return new Response(p.get("hub.challenge") ?? "", { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return new Response("Forbidden", { status: 403 });
}

type Aviso = {
  object?: string;
  entry?: { id?: string; changes?: { field?: string; value?: { leadgen_id?: string; field_data?: LeadMeta["field_data"] } & Partial<LeadMeta> }[] }[];
};

export async function POST(request: Request) {
  const corpo = await request.text();
  const { appSecret } = metaEnv();

  if (appSecret) {
    if (!assinaturaValida(corpo, request.headers.get("x-hub-signature-256"), appSecret)) {
      return new Response("Assinatura inválida", { status: 401 });
    }
  } else if (!dev) {
    // Em produção nunca aceita aviso sem assinatura
    return new Response("META_APP_SECRET não configurado", { status: 500 });
  } else {
    console.warn("[meta] META_APP_SECRET vazio: aceitando aviso sem conferir assinatura (só em desenvolvimento).");
  }

  let aviso: Aviso;
  try {
    aviso = JSON.parse(corpo);
  } catch {
    return new Response("JSON inválido", { status: 400 });
  }
  if (aviso.object !== "page") return Response.json({ ok: true, ignorado: true });

  const resultados: { lead: string; novo?: boolean; telegram?: string; erro?: string }[] = [];

  for (const entry of aviso.entry ?? []) {
    for (const ch of entry.changes ?? []) {
      if (ch.field !== "leadgen" || !ch.value?.leadgen_id) continue;
      const leadgenId = String(ch.value.leadgen_id);
      try {
        // Em desenvolvimento, o script de teste manda as respostas junto (sem chamar o Meta)
        const meta: LeadMeta =
          dev && ch.value.field_data ? { ...(ch.value as LeadMeta), id: leadgenId } : await buscarLeadMeta(leadgenId);

        resultados.push(await processarLead(meta));
      } catch (e) {
        console.error(`[meta] lead ${leadgenId}:`, e);
        resultados.push({ lead: leadgenId, erro: e instanceof Error ? e.message : String(e) });
      }
    }
  }

  // Se algum falhou, devolve 500 pro Meta tentar de novo (os que já entraram não duplicam)
  const falhou = resultados.some((r) => r.erro);
  return Response.json({ ok: !falhou, resultados }, { status: falhou ? 500 : 200 });
}
