export type StageId =
  | "novo"
  | "qualificado"
  | "apresentado"
  | "visita"
  | "negociacao"
  | "fechado";

export type Status = StageId | "descartado";

export type Note = { id: string; text: string; at: number };

export type Lead = {
  id: string;
  nome: string;
  telefone: string;
  investimento: string;
  imovel: string;
  origem: string;
  entrada: number; // timestamp (ms)
  status: Status;
  motivoDescarte?: string;
  descartadoEm?: number;
  etapaAntesDescarte?: StageId;
  fechadoEm?: number;
  contatadoEm?: number; // quando o Iago chamou no WhatsApp pela primeira vez
  notas: Note[];
  novo: boolean;
};

export const STAGES: { id: StageId; nome: string; descricao: string; cor: string }[] = [
  { id: "novo", nome: "Novo", descricao: "Acabou de entrar", cor: "var(--stage-novo)" },
  { id: "qualificado", nome: "Qualificado", descricao: "Perfil confirmado", cor: "var(--stage-qualificado)" },
  { id: "apresentado", nome: "Imóvel apresentado", descricao: "Já recebeu a apresentação do imóvel", cor: "var(--stage-apresentado)" },
  { id: "visita", nome: "Visita", descricao: "Visita agendada ou realizada", cor: "var(--stage-visita)" },
  { id: "negociacao", nome: "Negociação", descricao: "Proposta e condições em discussão", cor: "var(--stage-negociacao)" },
  { id: "fechado", nome: "Fechado", descricao: "Venda concluída", cor: "var(--stage-fechado)" },
];

// Colunas visíveis no funil (Fechado fica fora, numa aba própria)
export const BOARD_STAGES = STAGES.filter((s) => s.id !== "fechado");

export const DISCARD_COLOR = "var(--stage-descartado)";

export const stageById = (id: StageId) => STAGES.find((s) => s.id === id)!;

export const nextStage = (id: StageId): StageId | null => {
  const i = STAGES.findIndex((s) => s.id === id);
  return i >= 0 && i < STAGES.length - 1 ? STAGES[i + 1].id : null;
};

// ---------- Configurações ----------

export type Settings = {
  nomeCorretor: string;
  tema: "escuro" | "claro";
  empreendimentos: string[];
  faixas: string[];
  motivos: string[];
  mensagemWhatsApp: string; // {nome} vira o primeiro nome do lead
  telegramAtivo: boolean;
  telegramChatId: string;
};

// Resultado da última verificação dos avisos (src/lib/server/saude.ts)
export type Saude = {
  em: number;
  ok: boolean;
  problemas: string[];
  grupo?: string;
  automaticaEm?: number; // última vez que a verificação diária rodou
};

export const DEFAULT_SETTINGS: Settings = {
  nomeCorretor: "Iago",
  tema: "escuro",
  empreendimentos: ["Epic Barra", "Summit", "Grand Yacht"],
  faixas: ["Até R$ 600 mil", "R$ 600 mil a 1 mi", "R$ 1 a 1,5 mi", "R$ 1,5 a 3 mi", "Acima de R$ 3 mi"],
  motivos: ["Quer alugar", "Orçamento abaixo", "Fora da região", "Sumiu", "Comprou com outro", "Só curiosidade"],
  mensagemWhatsApp: "Olá {nome}, tudo bem? Aqui é o Iago, vi seu interesse no {imovel}. Posso te passar mais detalhes?",
  telegramAtivo: false,
  telegramChatId: "",
};

export const primeiroNome = (nome: string) => nome.split(" ")[0];

export const whatsappLink = (lead: Pick<Lead, "telefone" | "nome" | "imovel">, mensagem?: string) => {
  const base = `https://wa.me/${lead.telefone.replace(/\D/g, "")}`;
  const msg = mensagem?.trim()
    ? mensagem.replaceAll("{nome}", primeiroNome(lead.nome)).replaceAll("{imovel}", lead.imovel)
    : "";
  return msg ? `${base}?text=${encodeURIComponent(msg)}` : base;
};

export function tempoDesde(ts: number, now: number) {
  const min = Math.max(0, Math.floor((now - ts) / 60000));
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 30) return d === 1 ? "há 1 dia" : `há ${d} dias`;
  const m = Math.floor(d / 30);
  return m === 1 ? "há 1 mês" : `há ${m} meses`;
}

export function dataHora(ts: number) {
  return new Date(ts).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const uid = () => Math.random().toString(36).slice(2, 10);

// ---------- Dados fake (Fase 1) ----------

const DAY = 86400000;
const ORIGEM = (imovel: string) => `Anúncio ${imovel} — Formulário Meta`;

type Seed = Omit<Lead, "id" | "entrada" | "notas" | "origem"> & { minAtras: number; notas?: string[] };

// Os leads "de destaque" (os do documento + alguns recentes)
const SEEDS: Seed[] = [
  { nome: "Wellen Fernandes", telefone: "+55 61 99956-9851", investimento: "R$ 1 a 1,5 mi", imovel: "Epic Barra", status: "novo", novo: true, minAtras: 4 },
  { nome: "Rafael Costa", telefone: "+55 82 99123-4567", investimento: "R$ 1,5 a 3 mi", imovel: "Grand Yacht", status: "novo", novo: true, minAtras: 38 },
  { nome: "Juliana Prado", telefone: "+55 81 98877-6655", investimento: "R$ 600 mil a 1 mi", imovel: "Summit", status: "novo", novo: true, minAtras: 135 },
  { nome: "Thiago Albuquerque", telefone: "+55 82 98111-2233", investimento: "Acima de R$ 3 mi", imovel: "Epic Barra", status: "novo", novo: false, minAtras: 60 * 20 },
  { nome: "Marcos Tavares", telefone: "+55 82 99888-1122", investimento: "R$ 600 mil a 1 mi", imovel: "Summit", status: "qualificado", novo: false, minAtras: 60 * 26, notas: ["Pediu planta do apto de 3 quartos. Mandei no WhatsApp."] },
  { nome: "Luísa Andrade", telefone: "+55 82 99777-3344", investimento: "R$ 1,5 a 3 mi", imovel: "Grand Yacht", status: "apresentado", novo: false, minAtras: 60 * 24 * 4, notas: ["Quer andar alto, vista mar. Compra à vista com venda de outro imóvel."] },
  { nome: "Pedro Lins", telefone: "+55 82 99666-5566", investimento: "Acima de R$ 3 mi", imovel: "Epic Barra", status: "visita", novo: false, minAtras: 60 * 24 * 6, notas: ["Visita marcada sábado 10h no decorado."] },
  { nome: "Ricardo Menezes", telefone: "+55 21 99876-5432", investimento: "Acima de R$ 3 mi", imovel: "Grand Yacht", status: "negociacao", novo: false, minAtras: 60 * 24 * 15, notas: ["Proposta: 30% entrada + permuta. Aguardando retorno da construtora."] },
  { nome: "Ana Clara Moura", telefone: "+55 82 98321-4455", investimento: "R$ 1 a 1,5 mi", imovel: "Epic Barra", status: "fechado", novo: false, minAtras: 60 * 24 * 28, notas: ["Contrato assinado! Unidade 1402."] },
  { nome: "Carla Mendes", telefone: "+55 82 99555-7788", investimento: "Até R$ 600 mil", imovel: "Summit", status: "descartado", motivoDescarte: "Orçamento abaixo", novo: false, minAtras: 60 * 24 * 5 },
];

const PRIMEIROS = ["Larissa", "Bruno", "Mariana", "Eduardo", "Renata", "Felipe", "Isabela", "Henrique", "Camila", "Gustavo", "Beatriz", "Fernando", "Patrícia", "Diego", "Aline", "Rodrigo", "Vanessa", "Lucas", "Tatiane", "André", "Priscila", "Marcelo", "Débora", "Caio", "Letícia", "Vitor", "Sabrina", "Otávio"];
const SOBRENOMES = ["Gomes", "Cavalcanti", "Vasconcelos", "Pimentel", "Lyra", "Barros", "Torres", "Dantas", "Wanderley", "Rocha", "Lemos", "Brandão", "Souto", "Farias", "Melo", "Omena", "Calheiros", "Tenório", "Acioli", "Braga", "Nogueira", "Ramalho"];

// Gerador pseudo-aleatório com semente (dados iguais a cada "restaurar")
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weighted<T>(r: () => number, items: [T, number][]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let x = r() * total;
  for (const [v, w] of items) if ((x -= w) < 0) return v;
  return items[items.length - 1][0];
}

// Histórico de ~60 dias pra deixar os gráficos com cara de real
function historico(now: number): Lead[] {
  const r = rng(20261203);
  const out: Lead[] = [];
  const motivos = DEFAULT_SETTINGS.motivos;
  for (let dia = 1; dia <= 60; dia++) {
    const date = new Date(now - dia * DAY);
    const dow = date.getDay();
    // mais leads no começo da semana, menos no domingo; leve crescimento recente
    const base = [0.6, 1.8, 1.6, 1.4, 1.2, 1.0, 0.8][dow] * (dia < 20 ? 1.35 : 1);
    const n = Math.floor(base + r() * 1.6);
    for (let k = 0; k < n; k++) {
      const entrada = now - dia * DAY - Math.floor((r() * 14 + 7) * 3600000) + 12 * 3600000;
      const imovel = weighted(r, [["Epic Barra", 45], ["Grand Yacht", 30], ["Summit", 25]]);
      const investimento = weighted(r, [
        ["Até R$ 600 mil", 14],
        ["R$ 600 mil a 1 mi", 26],
        ["R$ 1 a 1,5 mi", 28],
        ["R$ 1,5 a 3 mi", 21],
        ["Acima de R$ 3 mi", 11],
      ]);
      let status: Status;
      if (dia <= 3) status = weighted(r, [["qualificado", 5], ["apresentado", 2], ["descartado", 2]]);
      else if (dia <= 12)
        status = weighted(r, [["qualificado", 2], ["apresentado", 3], ["visita", 2], ["descartado", 5]]);
      else status = weighted(r, [["descartado", 72], ["fechado", 8], ["negociacao", 6], ["visita", 4], ["apresentado", 4]]);

      const motivo =
        status === "descartado"
          ? investimento === "Até R$ 600 mil" && r() < 0.6
            ? "Orçamento abaixo"
            : weighted(r, motivos.map((m, i) => [m, [16, 10, 6, 30, 9, 14][i]] as [string, number]))
          : undefined;
      const d = () => Math.floor(r() * 10);
      out.push({
        id: uid(),
        nome: `${PRIMEIROS[Math.floor(r() * PRIMEIROS.length)]} ${SOBRENOMES[Math.floor(r() * SOBRENOMES.length)]}`,
        telefone: `+55 82 9${d()}${d()}${d()}${d()}-${d()}${d()}${d()}${d()}`,
        investimento,
        imovel,
        origem: ORIGEM(imovel),
        entrada,
        status,
        motivoDescarte: motivo,
        descartadoEm: motivo ? Math.min(entrada + Math.floor((1 + r() * 6) * DAY), now - 3600000) : undefined,
        etapaAntesDescarte: motivo ? "qualificado" : undefined,
        fechadoEm: status === "fechado" ? Math.min(entrada + Math.floor((10 + r() * 20) * DAY), now - 3600000) : undefined,
        notas: [],
        novo: false,
      });
    }
  }
  return out;
}

export function seedLeads(now: number): Lead[] {
  const destaque = SEEDS.map(({ minAtras, notas, ...s }) => {
    const entrada = now - minAtras * 60000;
    return {
      ...s,
      id: uid(),
      origem: ORIGEM(s.imovel),
      entrada,
      descartadoEm: s.status === "descartado" ? entrada + DAY : undefined,
      etapaAntesDescarte: s.status === "descartado" ? ("qualificado" as StageId) : undefined,
      fechadoEm: s.status === "fechado" ? now - 2 * DAY : undefined,
      notas: (notas ?? []).map((text) => ({ id: uid(), text, at: entrada + 3600000 })),
    };
  });
  return [...destaque, ...historico(now)];
}

export function randomLead(now: number, settings: Settings): Lead {
  const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  const imovel = pick(settings.empreendimentos.length ? settings.empreendimentos : DEFAULT_SETTINGS.empreendimentos);
  const n = () => Math.floor(Math.random() * 10);
  return {
    id: uid(),
    nome: `${pick(PRIMEIROS)} ${pick(SOBRENOMES)}`,
    telefone: `+55 82 9${n()}${n()}${n()}${n()}-${n()}${n()}${n()}${n()}`,
    investimento: pick(settings.faixas.length > 1 ? settings.faixas.slice(1) : DEFAULT_SETTINGS.faixas),
    imovel,
    origem: ORIGEM(imovel),
    entrada: now,
    status: "novo",
    notas: [],
    novo: true,
  };
}

// ---------- Tarefas ----------

export type TaskTipo = "responder" | "ligar" | "visita" | "enviar" | "reuniao" | "outro";
export type TaskStatus = "pendente" | "feita" | "cancelada";

export type Task = {
  id: string;
  titulo: string;
  tipo: TaskTipo;
  data: string; // AAAA-MM-DD (dia local)
  hora?: string; // HH:MM
  leadId?: string;
  obs?: string;
  status: TaskStatus;
  adiamentos: number;
  automatica?: boolean;
  criadaEm: number;
  concluidaEm?: number;
};

export const TASK_TIPOS: { id: TaskTipo; nome: string; emoji: string }[] = [
  { id: "responder", nome: "Responder", emoji: "💬" },
  { id: "ligar", nome: "Ligar", emoji: "📞" },
  { id: "visita", nome: "Visita", emoji: "🏠" },
  { id: "enviar", nome: "Enviar material", emoji: "📄" },
  { id: "reuniao", nome: "Reunião", emoji: "🤝" },
  { id: "outro", nome: "Outro", emoji: "📌" },
];
export const tipoById = (id: TaskTipo) => TASK_TIPOS.find((t) => t.id === id) ?? TASK_TIPOS[5];

const pad = (n: number) => String(n).padStart(2, "0");
export const dateKey = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const keyToDate = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (k: string, n: number) => {
  const d = keyToDate(k);
  d.setDate(d.getDate() + n);
  return dateKey(d.getTime());
};
export function diaLabel(k: string, hoje: string) {
  if (k === hoje) return "Hoje";
  if (k === addDays(hoje, 1)) return "Amanhã";
  if (k === addDays(hoje, -1)) return "Ontem";
  return keyToDate(k).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
}

export function tarefaNovoLead(lead: Lead, now: number): Task {
  return {
    id: uid(),
    titulo: `Responder ${primeiroNome(lead.nome)} (lead novo)`,
    tipo: "responder",
    data: dateKey(now),
    leadId: lead.id,
    status: "pendente",
    adiamentos: 0,
    automatica: true,
    criadaEm: now,
  };
}

export function seedTarefas(leads: Lead[], now: number): Task[] {
  const hoje = dateKey(now);
  const by = (nome: string) => leads.find((l) => l.nome === nome)?.id;
  const t = (p: Partial<Task> & Pick<Task, "titulo" | "tipo" | "data">): Task => ({
    id: uid(),
    status: "pendente",
    adiamentos: 0,
    criadaEm: now - DAY,
    ...p,
  });
  const automaticas = leads
    .filter((l) => l.status === "novo")
    .map((l) => ({ ...tarefaNovoLead(l, l.entrada), data: dateKey(l.entrada) < hoje ? hoje : dateKey(l.entrada) }));
  return [
    ...automaticas,
    t({ titulo: "Retornar sobre a proposta da construtora", tipo: "ligar", data: hoje, hora: "15:00", leadId: by("Ricardo Menezes") }),
    t({ titulo: "Apresentar unidades com vista mar", tipo: "enviar", data: addDays(hoje, -1), hora: "11:00", leadId: by("Luísa Andrade") }),
    t({ titulo: "Enviar tabela de preços do Summit", tipo: "enviar", data: addDays(hoje, 1), leadId: by("Marcos Tavares") }),
    t({ titulo: "Visita ao decorado do Epic Barra", tipo: "visita", data: addDays(hoje, 2), hora: "10:00", leadId: by("Pedro Lins"), obs: "Levar planta das coberturas." }),
    t({ titulo: "Atualizar material de divulgação do Grand Yacht", tipo: "outro", data: addDays(hoje, 3) }),
    t({ titulo: "Confirmar documentação para o contrato", tipo: "reuniao", data: addDays(hoje, -1), hora: "16:00", leadId: by("Ana Clara Moura"), status: "feita", concluidaEm: now - DAY / 2 }),
    t({ titulo: "Responder Carla sobre valores", tipo: "responder", data: addDays(hoje, -2), leadId: by("Carla Mendes"), status: "cancelada" }),
  ];
}
