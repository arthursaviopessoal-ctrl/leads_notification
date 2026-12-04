"use client";

import { useState } from "react";

export function DiscardModal({
  nome,
  motivos,
  onCancel,
  onConfirm,
}: {
  nome: string;
  motivos: string[];
  onCancel: () => void;
  onConfirm: (motivo: string) => void;
}) {
  const [motivo, setMotivo] = useState<string | null>(null);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="fade-in absolute inset-0 bg-[var(--overlay)]" onClick={onCancel} />
      <div
        role="dialog"
        aria-label="Descartar lead"
        className="sheet-up relative w-full rounded-t-3xl border border-line bg-surface-2 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-w-sm sm:rounded-3xl"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line sm:hidden" />
        <h2 className="text-lg font-semibold text-ink">Descartar {nome.split(" ")[0]}?</h2>
        <p className="mt-0.5 text-sm text-muted">Escolha o motivo do descarte.</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {motivos.map((m) => {
            const on = motivo === m;
            return (
              <button
                key={m}
                onClick={() => setMotivo(m)}
                aria-pressed={on}
                className={`h-12 rounded-xl border px-3 text-sm font-medium transition ${
                  on ? "border-danger bg-danger-soft text-danger" : "border-line text-ink hover:bg-surface-3"
                }`}
              >
                {m}
              </button>
            );
          })}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button onClick={onCancel} className="h-12 rounded-full border border-line font-semibold text-ink hover:bg-surface-3">
            Cancelar
          </button>
          <button
            onClick={() => motivo && onConfirm(motivo)}
            disabled={!motivo}
            className="h-12 rounded-full bg-danger font-semibold text-white hover:brightness-110 disabled:bg-surface-3 disabled:text-muted"
          >
            Descartar
          </button>
        </div>
      </div>
    </div>
  );
}
