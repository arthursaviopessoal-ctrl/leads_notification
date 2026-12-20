"use client";

import { useEffect, useState } from "react";
import { Saude, Settings, whatsappLink } from "@/lib/leads";
import { TelegramChat, TelegramStatus, telegramChats, telegramSalvar, telegramStatus, telegramTeste } from "@/lib/telegram";
import { IconPlus, IconX } from "./icons";

type Destino = Pick<Settings, "telegramAtivo" | "telegramChatId">;

type Props = {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  saude: Saude | null;
  onConferir: () => Promise<void>;
  onTelegram: (t: Destino) => void;
  onSimulate: () => void;
  onResetLeads: () => void;
  onClearLeads: () => void;
  onResetSettings: () => void;
};

export function SettingsView({ settings, onChange, saude, onConferir, onTelegram, onSimulate, onResetLeads, onClearLeads, onResetSettings }: Props) {
  const exemplo = whatsappLink({ telefone: "+55 82 99999-0000", nome: "Wellen Fernandes", imovel: "Epic Barra" }, settings.mensagemWhatsApp);
  const preview = settings.mensagemWhatsApp.replaceAll("{nome}", "Wellen").replaceAll("{imovel}", "Epic Barra");

  return (
    <div className="thin-scrollbar flex-1 overflow-y-auto px-4 pb-8 sm:px-6">
      <div className="max-w-3xl space-y-4">
        <Section title="Geral">
          <Field label="Nome do corretor" hint="Aparece no topo do painel">
            <input
              value={settings.nomeCorretor}
              onChange={(e) => onChange({ nomeCorretor: e.target.value })}
              className="h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-[15px] text-ink outline-none focus:border-accent"
            />
          </Field>
          <Field label="Tema">
            <div className="grid grid-cols-2 gap-2 sm:max-w-sm">
              {(
                [
                  ["escuro", "Escuro", "#111b21", "#202c33"],
                  ["claro", "Claro", "#efeae2", "#ffffff"],
                ] as const
              ).map(([v, label, bg, card]) => (
                <button
                  key={v}
                  onClick={() => onChange({ tema: v })}
                  aria-pressed={settings.tema === v}
                  className={`flex items-center gap-3 rounded-xl border p-2.5 text-left text-sm font-medium transition ${
                    settings.tema === v ? "border-accent bg-accent-soft text-ink" : "border-line text-muted hover:text-ink"
                  }`}
                >
                  <span className="flex h-9 w-12 items-end gap-1 rounded-lg p-1.5" style={{ background: bg }}>
                    <span className="h-3 flex-1 rounded-sm" style={{ background: card }} />
                    <span className="h-5 flex-1 rounded-sm" style={{ background: "#00a884" }} />
                  </span>
                  {label}
                </button>
              ))}
            </div>
          </Field>
        </Section>

        <Section title="WhatsApp" sub="Mensagem que já vem escrita quando você toca em “Falar no WhatsApp”">
          <Field label="Mensagem inicial" hint="Use {nome} para o primeiro nome do lead e {imovel} para o empreendimento. Deixe em branco para abrir sem texto.">
            <textarea
              value={settings.mensagemWhatsApp}
              onChange={(e) => onChange({ mensagemWhatsApp: e.target.value })}
              rows={3}
              className="w-full resize-none rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-[15px] text-ink outline-none focus:border-accent"
            />
          </Field>
          {preview.trim() && (
            <div className="wallpaper rounded-xl p-3">
              <div className="ml-auto max-w-[85%] rounded-lg rounded-tr-none bg-note px-3 py-2 text-sm text-ink shadow-sm">
                {preview}
              </div>
              <a href={exemplo} target="_blank" rel="noopener noreferrer" className="mt-2 block text-right text-xs text-accent-ink hover:underline">
                Testar link de exemplo
              </a>
            </div>
          )}
        </Section>

        <Section title="Empreendimentos" sub="Aparecem nos filtros e nos gráficos">
          <ListEditor items={settings.empreendimentos} onChange={(empreendimentos) => onChange({ empreendimentos })} placeholder="Novo empreendimento" />
        </Section>

        <Section title="Faixas de investimento" sub="Na ordem em que aparecem nos filtros e gráficos">
          <ListEditor items={settings.faixas} onChange={(faixas) => onChange({ faixas })} placeholder="Ex.: R$ 3 a 5 mi" />
        </Section>

        <Section title="Motivos de descarte" sub="Opções que aparecem ao descartar um lead">
          <ListEditor items={settings.motivos} onChange={(motivos) => onChange({ motivos })} placeholder="Novo motivo" />
        </Section>

        <Section title="Notificações no Telegram" sub="Aviso na hora quando chegar lead novo">
          <TelegramSetup settings={settings} saude={saude} onConferir={onConferir} onTelegram={onTelegram} />
        </Section>

        <Section title="Dados" sub="Leads de teste e começo do uso real">
          <div className="flex flex-wrap gap-2">
            <button onClick={onSimulate} className="h-11 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent hover:brightness-110">
              Simular lead chegando
            </button>
            <button
              onClick={() => confirm("Voltar aos leads de teste originais? As mudanças feitas nos leads serão perdidas.") && onResetLeads()}
              className="h-11 rounded-full border border-line px-4 text-sm font-semibold text-ink hover:bg-surface-3"
            >
              Restaurar leads de teste
            </button>
            <button
              onClick={() =>
                confirm("Apagar TODOS os leads e tarefas para começar o uso real? Isso não pode ser desfeito.") && onClearLeads()
              }
              className="h-11 rounded-full border border-line px-4 text-sm font-semibold text-danger hover:bg-danger-soft"
            >
              Começar do zero
            </button>
            <button
              onClick={() => confirm("Voltar as configurações ao padrão? O Telegram continua como está.") && onResetSettings()}
              className="h-11 rounded-full px-4 text-sm font-semibold text-danger hover:bg-danger-soft"
            >
              Restaurar configurações
            </button>
          </div>
        </Section>

        <Section title="Acesso" sub="O painel pede senha quando está na internet">
          <form action="/api/login?sair=1" method="post">
            <button className="h-11 rounded-full border border-line px-4 text-sm font-semibold text-ink hover:bg-surface-3">
              Sair deste aparelho
            </button>
          </form>
        </Section>
      </div>
    </div>
  );
}

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[20px] bg-surface p-5">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      {sub && <p className="text-xs text-muted">{sub}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-ink">{label}</p>
      {children}
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function ListEditor({ items, onChange, placeholder }: { items: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [novo, setNovo] = useState("");
  const add = () => {
    const v = novo.trim();
    if (!v || items.includes(v)) return;
    onChange([...items, v]);
    setNovo("");
  };
  return (
    <div>
      <ul className="flex flex-wrap gap-2">
        {items.map((it) => (
          <li key={it} className="flex items-center gap-1 rounded-full bg-surface-2 py-1 pr-1 pl-3 text-sm text-ink">
            {it}
            <button
              onClick={() => onChange(items.filter((x) => x !== it))}
              aria-label={`Remover ${it}`}
              className="rounded-full p-1 text-muted hover:bg-surface-3 hover:text-danger"
            >
              <IconX width={14} height={14} />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <input
          value={novo}
          onChange={(e) => setNovo(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder={placeholder}
          className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface-2 px-3 text-sm text-ink outline-none placeholder:text-muted focus:border-accent"
        />
        <button
          onClick={add}
          disabled={!novo.trim()}
          className="flex h-10 items-center gap-1 rounded-full bg-surface-3 px-3 text-sm font-semibold text-ink disabled:opacity-40"
        >
          <IconPlus width={16} height={16} /> Adicionar
        </button>
      </div>
    </div>
  );
}

const quando = (ms: number) =>
  new Date(ms).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

type TelegramProps = { settings: Settings; saude: Saude | null; onConferir: () => Promise<void>; onTelegram: (t: Destino) => void };

// Com os avisos ligados, fica bloqueado: trocar o grupo exige tocar em "Alterar" e confirmar
function TelegramSetup(props: TelegramProps) {
  const { settings, saude, onConferir, onTelegram } = props;
  const [editando, setEditando] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  if (editando || !settings.telegramAtivo || !settings.telegramChatId) {
    return (
      <TelegramForm
        settings={settings}
        onCancelar={editando ? () => setEditando(false) : undefined}
        onSalvo={(t) => {
          onTelegram(t);
          setEditando(false);
        }}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-surface-2 p-4">
        <p className="text-sm font-semibold text-ink">🔒 Avisos ligados{saude?.grupo ? ` em “${saude.grupo}”` : ""}</p>
        <p className="mt-0.5 text-xs text-muted">ID {settings.telegramChatId}</p>
        {saude && (
          <p className={`mt-3 text-sm ${saude.ok ? "text-accent-ink" : "text-danger"}`}>
            {saude.ok ? "Conexão funcionando" : saude.problemas.join(" ")} · conferido em {quando(saude.em)}
          </p>
        )}
        <p className="mt-1 text-xs text-muted">
          {saude?.automaticaEm
            ? `Última verificação diária: ${quando(saude.automaticaEm)}.`
            : "A verificação diária ainda não rodou."}{" "}
          Ela não manda mensagem; se algo falhar, aparece um aviso vermelho no painel.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          onClick={async () => {
            setOcupado(true);
            await onConferir();
            setOcupado(false);
          }}
          disabled={ocupado}
          className="pill"
        >
          {ocupado ? "Verificando…" : "Verificar agora"}
        </button>
        <button
          onClick={() => confirm("Alterar quem recebe os avisos? Se ficar errado, os leads novos deixam de avisar.") && setEditando(true)}
          className="pill"
        >
          Alterar
        </button>
      </div>
    </div>
  );
}

function TelegramForm({ settings, onSalvo, onCancelar }: { settings: Settings; onSalvo: (t: Destino) => void; onCancelar?: () => void }) {
  const [chatId, setChatId] = useState(settings.telegramChatId);
  const [ativo, setAtivo] = useState(true);
  const [status, setStatus] = useState<(TelegramStatus & { erro?: string }) | null>(null);
  const [chats, setChats] = useState<TelegramChat[] | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState<"" | "status" | "chats" | "teste" | "salvar">("");

  const verificar = async () => {
    setOcupado("status");
    setStatus(await telegramStatus());
    setOcupado("");
  };
  useEffect(() => {
    let vivo = true;
    telegramStatus().then((s) => vivo && setStatus(s));
    return () => {
      vivo = false;
    };
  }, []);

  const buscarChats = async () => {
    setOcupado("chats");
    setMsg(null);
    const r = await telegramChats();
    setOcupado("");
    if (!r.ok) return setMsg({ ok: false, texto: r.erro ?? "Erro ao buscar conversas." });
    setChats(r.chats ?? []);
  };

  const testar = async () => {
    setOcupado("teste");
    setMsg(null);
    const r = await telegramTeste(chatId);
    setOcupado("");
    setMsg(r.ok ? { ok: true, texto: "Mensagem de teste enviada. Confere no Telegram!" } : { ok: false, texto: r.erro ?? "Erro ao enviar." });
  };

  const salvar = async () => {
    setOcupado("salvar");
    setMsg(null);
    const r = await telegramSalvar(chatId, ativo);
    setOcupado("");
    if (!r.ok || !r.config) return setMsg({ ok: false, texto: r.erro ?? "Erro ao salvar." });
    setMsg({ ok: true, texto: "Salvo." });
    onSalvo(r.config);
  };

  const pronto = Boolean(status?.configurado);
  const temChat = /^-?\d{3,20}$/.test(chatId.trim());
  const passo = "flex gap-3";
  const num = (n: number, ok: boolean) => (
    <span
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
        ok ? "bg-accent text-on-accent" : "bg-surface-3 text-muted"
      }`}
    >
      {ok ? "✓" : n}
    </span>
  );

  return (
    <div className="space-y-5">
      {/* Passo 1: token */}
      <div className={passo}>
        {num(1, pronto)}
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm font-semibold text-ink">Criar o bot e colocar o token</p>
          {pronto ? (
            <p className="text-sm text-muted">
              Bot conectado: <span className="font-semibold text-accent-ink">@{status?.bot?.usuario}</span>
            </p>
          ) : (
            <>
              <ol className="list-decimal space-y-1 pl-4 text-sm text-muted">
                <li>
                  No Telegram, abra o <span className="font-semibold text-ink">@BotFather</span>, mande <code className="rounded bg-surface-3 px-1">/newbot</code> e
                  escolha um nome.
                </li>
                <li>
                  Copie o token que ele mandar e cole no arquivo <code className="rounded bg-surface-3 px-1">.env.local</code> do projeto, na linha{" "}
                  <code className="rounded bg-surface-3 px-1">TELEGRAM_BOT_TOKEN=</code>
                </li>
                <li>Salve o arquivo e toque em “Verificar”.</li>
              </ol>
              {status && (
                <p className="text-sm text-danger">
                  {status.erro ?? "Ainda não achei o token: a linha TELEGRAM_BOT_TOKEN= do .env.local está vazia."}
                </p>
              )}
              <button onClick={verificar} disabled={ocupado !== ""} className="pill">
                {ocupado === "status" ? "Verificando…" : "Verificar"}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Passo 2: chat */}
      <div className={`${passo} ${pronto ? "" : "opacity-50"}`}>
        {num(2, pronto && temChat)}
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm font-semibold text-ink">Escolher quem recebe</p>
          <p className="text-sm text-muted">
            O Iago abre o bot no Telegram e toca em <span className="font-semibold text-ink">Iniciar</span> (ou adiciona o bot num grupo e manda
            qualquer mensagem). Depois toque em “Procurar conversas”.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={buscarChats} disabled={!pronto || ocupado !== ""} className="pill">
              {ocupado === "chats" ? "Procurando…" : "Procurar conversas"}
            </button>
            <input
              value={chatId}
              onChange={(e) => setChatId(e.target.value)}
              placeholder="ou digite o chat id"
              disabled={!pronto}
              className="h-10 w-48 rounded-full border border-line bg-surface-2 px-4 text-sm text-ink outline-none placeholder:text-muted focus:border-accent"
            />
          </div>
          {chats && (
            <ul className="space-y-1.5">
              {chats.length === 0 && (
                <li className="text-sm text-muted">Nenhuma conversa ainda. Abra o bot, toque em Iniciar e procure de novo.</li>
              )}
              {chats.map((c) => {
                const on = chatId === c.id;
                return (
                  <li key={c.id}>
                    <button
                      onClick={() => setChatId(c.id)}
                      className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-sm transition ${
                        on ? "bg-accent-soft ring-1 ring-accent" : "bg-surface-2 hover:bg-surface-3"
                      }`}
                    >
                      <span className="flex-1 font-semibold text-ink">{c.nome}</span>
                      <span className="text-xs text-muted">{c.tipo}</span>
                      {on && <span className="text-xs font-semibold text-accent-ink">selecionado</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Passo 3: ligar */}
      <div className={`${passo} ${pronto && temChat ? "" : "opacity-50"}`}>
        {num(3, false)}
        <div className="min-w-0 flex-1 space-y-3">
          <p className="text-sm font-semibold text-ink">Testar e salvar</p>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={testar} disabled={!pronto || !temChat || ocupado !== ""} className="pill">
              {ocupado === "teste" ? "Enviando…" : "Enviar mensagem de teste"}
            </button>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink">
              <input
                type="checkbox"
                checked={ativo}
                disabled={!pronto || !temChat}
                onChange={(e) => setAtivo(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              Avisar quando chegar lead novo
            </label>
          </div>
          {msg && <p className={`text-sm ${msg.ok ? "text-accent-ink" : "text-danger"}`}>{msg.texto}</p>}
          <div className="flex flex-wrap gap-2">
            <button onClick={salvar} disabled={!pronto || !temChat || ocupado !== ""} className="pill pill-primary">
              {ocupado === "salvar" ? "Conferindo…" : "Salvar"}
            </button>
            {onCancelar && (
              <button onClick={onCancelar} className="pill">
                Cancelar
              </button>
            )}
          </div>
          <p className="text-xs text-muted">Só salva se o bot conseguir escrever nessa conversa.</p>
        </div>
      </div>
    </div>
  );
}
