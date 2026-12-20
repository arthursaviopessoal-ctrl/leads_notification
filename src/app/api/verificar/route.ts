// Verificação diária, chamada pela Vercel (horário no vercel.json). Não manda mensagem.
// Fica fora do login, então não devolve detalhes e só roda de verdade uma vez por hora.

import { connection } from "next/server";
import { verificar } from "@/lib/server/saude";
import { store } from "@/lib/server/store";

const UMA_HORA = 60 * 60 * 1000;

export async function GET() {
  await connection();
  try {
    const ultima = await store().lerSaude();
    const recente = ultima?.automaticaEm && Date.now() - ultima.automaticaEm < UMA_HORA;
    const s = recente ? ultima : await verificar(true);
    if (!s.ok && !recente) console.error("[verificar]", s.problemas.join(" | "));
    return Response.json({ ok: s.ok }, { status: s.ok ? 200 : 500 });
  } catch (e) {
    console.error("[verificar]", e);
    return Response.json({ ok: false }, { status: 500 });
  }
}
