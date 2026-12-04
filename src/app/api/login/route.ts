import { COOKIE, DURACAO_S, criarSessao, senhaCerta, senhaConfigurada } from "@/lib/server/sessao";

const cookieBase = `Path=/; HttpOnly; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;

export async function POST(request: Request) {
  const url = new URL(request.url);

  // Sair: apaga a sessão deste aparelho
  if (url.searchParams.get("sair")) {
    return new Response(null, {
      status: 303,
      headers: { Location: "/login", "Set-Cookie": `${COOKIE}=; ${cookieBase}; Max-Age=0` },
    });
  }

  if (!senhaConfigurada()) {
    return Response.json({ ok: false, erro: "A senha do painel ainda não foi definida (APP_PASSWORD)." }, { status: 503 });
  }

  let senha = "";
  try {
    senha = String(((await request.json()) as { senha?: unknown }).senha ?? "");
  } catch {}

  if (!senhaCerta(senha)) {
    await new Promise((r) => setTimeout(r, 800)); // freia quem tenta adivinhar
    return Response.json({ ok: false, erro: "Senha incorreta." }, { status: 401 });
  }

  return Response.json(
    { ok: true },
    { headers: { "Set-Cookie": `${COOKIE}=${criarSessao()}; ${cookieBase}; Max-Age=${DURACAO_S}` } },
  );
}
