// Porteiro do painel: sem sessão válida, manda pro /login (ou 401 nas APIs).
// Ficam de fora: a tela de login, a rota de login, o webhook do Meta
// (protegido pela assinatura do Meta), a entrada do Make (protegida por chave)
// e a verificação diária (não devolve nada do painel).

import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, senhaConfigurada, sessaoValida } from "@/lib/server/sessao";

export function proxy(request: NextRequest) {
  if (!senhaConfigurada()) {
    // Sem senha: liberado só no seu Mac. Na internet, nunca abre sem senha.
    if (process.env.NODE_ENV === "production") {
      return new NextResponse("Defina a variável APP_PASSWORD para liberar o painel.", { status: 503 });
    }
    return NextResponse.next();
  }

  if (sessaoValida(request.cookies.get(COOKIE)?.value)) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ ok: false, erro: "Faça login de novo." }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|login|privacidade|api/login|api/meta|api/make|api/verificar).*)"],
};
