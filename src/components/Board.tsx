"use client";

import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useRef, useState } from "react";
import { BOARD_STAGES, Lead, STAGES, StageId, tempoDesde, whatsappLink } from "@/lib/leads";
import { IconBuilding, IconClock, IconMoney, IconWhatsApp } from "./icons";

// Máximo de cards visíveis por coluna (o resto fica no "ver mais")
const LIMITE = 5;

type Props = {
  leads: Lead[]; // já filtrados, sem descartados
  now: number;
  onOpen: (id: string) => void;
  onMove: (id: string, stage: StageId) => void;
  onWhatsApp: (id: string) => void;
  mensagem: string;
};

export function Board({ leads, now, onOpen, onMove, onWhatsApp, mensagem }: Props) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeCol, setActiveCol] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // No celular: segurar o card ~0,25s pra arrastar (assim o scroll continua livre).
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );

  const active = leads.find((l) => l.id === activeId) ?? null;

  const onDragStart = (e: DragStartEvent) => {
    setActiveId(String(e.active.id));
    navigator.vibrate?.(15);
  };
  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    if (e.over) onMove(String(e.active.id), e.over.id as StageId);
  };

  const scrollToCol = (i: number) => {
    const el = scroller.current?.children[i] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
  };

  const onScroll = () => {
    const el = scroller.current;
    if (!el || !el.children[0]) return;
    const w = (el.children[0] as HTMLElement).offsetWidth + 12;
    setActiveCol(Math.round(el.scrollLeft / w));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Atalhos das etapas — só no celular */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 pb-2 sm:hidden">
        {BOARD_STAGES.map((s, i) => {
          const count = leads.filter((l) => l.status === s.id).length;
          const on = i === activeCol;
          return (
            <button
              key={s.id}
              onClick={() => scrollToCol(i)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                on ? "bg-accent-soft text-accent-ink" : "bg-surface-2 text-muted"
              }`}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: s.cor }} />
              {s.nome}
              <span className="tabular-nums opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
        <div
          ref={scroller}
          onScroll={onScroll}
          className="thin-scrollbar flex min-h-0 flex-1 snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 sm:snap-none sm:px-6"
        >
          {BOARD_STAGES.map((s) => (
            <Column
              key={s.id}
              stage={s}
              leads={leads.filter((l) => l.status === s.id)}
              now={now}
              onOpen={onOpen}
              onWhatsApp={onWhatsApp}
              activeId={activeId}
              mensagem={mensagem}
            />
          ))}
        </div>
        <DragOverlay dropAnimation={{ duration: 180, easing: "ease-out" }}>
          {active ? (
            <div className="rotate-2 scale-[1.03]">
              <CardBody lead={active} now={now} dragging />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}

function Column({
  stage,
  leads,
  now,
  onOpen,
  onWhatsApp,
  activeId,
  mensagem,
}: {
  mensagem: string;
  stage: (typeof STAGES)[number];
  leads: Lead[];
  now: number;
  onOpen: (id: string) => void;
  onWhatsApp: (id: string) => void;
  activeId: string | null;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  const [expandida, setExpandida] = useState(false);
  const sorted = [...leads].sort((a, b) => b.entrada - a.entrada);
  const visiveis = expandida ? sorted : sorted.slice(0, LIMITE);
  const ocultos = sorted.length - visiveis.length;

  return (
    <section
      ref={setNodeRef}
      className={`flex w-[86vw] max-w-sm shrink-0 snap-start flex-col rounded-[20px] border transition-colors sm:w-72 ${
        isOver ? "border-accent/60 bg-surface-3/60" : "border-transparent bg-surface"
      }`}
    >
      <header className="flex items-center gap-2 px-3.5 pt-3.5 pb-2.5">
        <div className="min-w-0">
          <p className="eyebrow flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: stage.cor }} />
            Etapa {BOARD_STAGES.findIndex((s) => s.id === stage.id) + 1}
          </p>
          <h2 className="mt-0.5 truncate text-base font-semibold text-ink">{stage.nome}</h2>
        </div>
        <span className="ml-auto self-start rounded-full bg-surface-2 px-2.5 py-1 text-xs font-bold text-muted tabular-nums">
          {leads.length}
        </span>
      </header>
      <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2">
        {visiveis.map((l) => (
          <DraggableCard key={l.id} lead={l} now={now} onOpen={onOpen} onWhatsApp={onWhatsApp} hidden={l.id === activeId} mensagem={mensagem} />
        ))}
        {(ocultos > 0 || expandida) && sorted.length > LIMITE && (
          <button
            onClick={() => setExpandida((e) => !e)}
            className="rounded-xl py-2.5 text-sm font-medium text-accent-ink hover:bg-surface-2"
          >
            {expandida ? "Mostrar menos" : `Ver mais ${ocultos} ${ocultos === 1 ? "lead" : "leads"}`}
          </button>
        )}
        {leads.length === 0 && (
          <div className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-xs text-muted">
            Nenhum lead aqui
          </div>
        )}
      </div>
    </section>
  );
}

function DraggableCard({
  lead,
  now,
  onOpen,
  onWhatsApp,
  hidden,
  mensagem,
}: {
  mensagem: string;
  lead: Lead;
  now: number;
  onOpen: (id: string) => void;
  onWhatsApp: (id: string) => void;
  hidden: boolean;
}) {
  const { setNodeRef, listeners, attributes } = useDraggable({ id: lead.id });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      role="button"
      onClick={() => onOpen(lead.id)}
      onKeyDown={(e) => e.key === "Enter" && onOpen(lead.id)}
      className={`touch-manipulation select-none outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-xl ${hidden ? "opacity-30" : ""}`}
    >
      <CardBody lead={lead} now={now} onWhatsApp={() => onWhatsApp(lead.id)} mensagem={mensagem} />
    </div>
  );
}

export function CardBody({
  lead,
  now,
  dragging,
  onWhatsApp,
  mensagem,
}: {
  mensagem?: string;
  lead: Lead;
  now: number;
  dragging?: boolean;
  onWhatsApp?: () => void;
}) {
  const stage = STAGES.find((s) => s.id === lead.status);
  return (
    <article
      className={`relative cursor-pointer overflow-hidden rounded-2xl border bg-surface-2 p-3 pl-4 transition ${
        dragging ? "border-accent/50 shadow-2xl shadow-black/40" : "border-line/60 shadow-sm shadow-black/10 hover:bg-surface-3"
      } ${lead.novo ? "ring-1 ring-accent/60" : ""}`}
    >
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: stage?.cor ?? "#94a3b8" }} />
      <div className="flex items-start gap-2">
        <h3 className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">{lead.nome}</h3>
        {lead.novo && (
          <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold tracking-wide text-on-accent uppercase">
            Novo
          </span>
        )}
      </div>
      <div className="mt-1.5 space-y-1 text-[13px] text-muted">
        <p className="flex items-center gap-1.5">
          <IconMoney width={14} height={14} className="shrink-0 opacity-70" />
          <span className="truncate font-medium text-ink/90">{lead.investimento}</span>
        </p>
        <p className="flex items-center gap-1.5">
          <IconBuilding width={14} height={14} className="shrink-0 opacity-70" />
          <span className="truncate">{lead.imovel}</span>
        </p>
      </div>
      <div className="mt-2 flex items-center justify-between">
        <span className={`flex items-center gap-1 text-xs ${lead.novo ? "font-medium text-accent-ink" : "text-muted"}`}>
          <IconClock width={13} height={13} />
          {tempoDesde(lead.entrada, now)}
        </span>
        {onWhatsApp && (
          <a
            href={whatsappLink(lead, mensagem)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Falar com ${lead.nome} no WhatsApp`}
            onClick={(e) => {
              e.stopPropagation();
              onWhatsApp();
            }}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            className="-m-1 rounded-full p-1.5 text-accent-ink hover:bg-accent-soft"
          >
            <IconWhatsApp width={18} height={18} />
          </a>
        )}
      </div>
    </article>
  );
}
