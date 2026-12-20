"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULT_SETTINGS, Settings } from "./leads";

// Fica no navegador (pra abrir rápido e aplicar o tema antes de pintar a tela)
// e também no servidor, que usa a mensagem do WhatsApp, empreendimentos, faixas
// e o Telegram quando chega lead do Meta. O tema é de cada aparelho.
const KEY = "leads-iago:settings:v1";

async function dados(body: object) {
  try {
    const res = await fetch("/api/dados", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return (await res.json()) as { ok: boolean; config?: Partial<Settings> | null };
  } catch {
    return { ok: false };
  }
}

const semTema = (s: Settings) => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { tema, ...resto } = s;
  return resto;
};

export function useSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const sincronizado = useRef(false); // só grava no servidor depois de ler de lá
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let s = DEFAULT_SETTINGS;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) s = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSettings(s);

    dados({ acao: "config" }).then((r) => {
      if (!r.ok) return;
      if (r.config) {
        setSettings((atual) => ({ ...DEFAULT_SETTINGS, ...(atual ?? {}), ...r.config, tema: (atual ?? s).tema }));
      } else {
        // Primeira vez: leva pro servidor o que estava salvo neste navegador
        dados({ acao: "salvarConfig", config: semTema(s) });
      }
      sincronizado.current = true;
    });
  }, []);

  useEffect(() => {
    if (!settings) return;
    localStorage.setItem(KEY, JSON.stringify(settings));
    document.documentElement.dataset.theme = settings.tema === "claro" ? "light" : "dark";
  }, [settings]);

  const salvarNoServidor = (s: Settings) => {
    if (!sincronizado.current) return;
    if (timer.current) clearTimeout(timer.current);
    // espera parar de digitar
    timer.current = setTimeout(() => dados({ acao: "salvarConfig", config: semTema(s) }), 600);
  };

  return {
    settings,
    update: (patch: Partial<Settings>) =>
      setSettings((s) => {
        if (!s) return s;
        const novo = { ...s, ...patch };
        if (Object.keys(patch).some((k) => k !== "tema")) salvarNoServidor(novo);
        return novo;
      }),
    // Já gravado pela rota do Telegram: só atualiza a tela
    aplicarTelegram: (t: Pick<Settings, "telegramAtivo" | "telegramChatId">) => setSettings((s) => s && { ...s, ...t }),
    // Volta tudo ao padrão, menos o Telegram (pra não desligar os avisos sem querer)
    reset: () =>
      setSettings((s) => {
        const novo = {
          ...DEFAULT_SETTINGS,
          ...(s && { tema: s.tema, telegramAtivo: s.telegramAtivo, telegramChatId: s.telegramChatId }),
        };
        salvarNoServidor(novo);
        return novo;
      }),
  };
}
