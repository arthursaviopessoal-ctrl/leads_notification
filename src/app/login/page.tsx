"use client";

import { useState } from "react";

export default function LoginPage() {
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senha }),
      });
      const r = (await res.json()) as { ok: boolean; erro?: string };
      if (r.ok) {
        window.location.replace("/");
        return;
      }
      setErro(r.erro ?? "Não deu certo.");
    } catch {
      setErro("Sem conexão com o servidor.");
    }
    setEnviando(false);
  };

  return (
    <main className="wallpaper flex flex-1 items-center justify-center p-4">
      <form onSubmit={entrar} className="w-full max-w-sm rounded-[24px] bg-panel p-6 shadow-xl sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-lg font-bold text-on-accent">L</span>
          <div>
            <p className="text-lg font-semibold text-ink">Leads Iago</p>
            <p className="text-[13px] text-muted">Gestão de leads</p>
          </div>
        </div>

        <label className="mt-8 block">
          <span className="eyebrow">Senha</span>
          <input
            type="password"
            autoFocus
            autoComplete="current-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            className="mt-2 h-12 w-full rounded-xl border border-line bg-surface-2 px-3 text-[15px] text-ink outline-none focus:border-accent"
          />
        </label>

        {erro && <p className="mt-3 text-sm font-semibold text-danger">{erro}</p>}

        <button
          disabled={enviando || !senha}
          className="mt-6 h-12 w-full rounded-full bg-accent text-[15px] font-semibold text-on-accent transition hover:brightness-110 disabled:opacity-50"
        >
          {enviando ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}
