"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarDays, GripVertical, MoreHorizontal } from "lucide-react";
import { handleActionResult } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/input";
import { formatCode, formatCurrency, formatDateOnly } from "@/lib/format";
import { cn } from "@/lib/utils";
import { stageDotClass } from "../../shared/labels";
import { moveDealAction } from "../actions";

export type KanbanDeal = {
  id: string;
  number: number;
  title: string;
  value: number;
  expectedCloseDate: Date | null;
  client: { id: string; name: string } | null;
  lead: { id: string; name: string } | null;
  owner: { id: string; name: string } | null;
};

export type KanbanColumn = {
  id: string;
  name: string;
  kind: "OPEN" | "WON" | "LOST";
  color: string | null;
  deals: KanbanDeal[];
};

type Items = Record<string, string[]>;
type PendingMove = { dealId: string; stageId: string; afterId: string | null; beforeId: string | null };

const buildItems = (columns: KanbanColumn[]): Items => Object.fromEntries(columns.map((column) => [column.id, column.deals.map((deal) => deal.id)]));
const buildDeals = (columns: KanbanColumn[]) => new Map(columns.flatMap((column) => column.deals.map((deal) => [deal.id, deal] as const)));

/**
 * `withActions` reserva espaço à direita do título para os botões "Mover para" e
 * "Arrastar", que ficam sobrepostos ao cartão (posição absoluta) — sem isso, títulos
 * longos passam por baixo dos botões.
 */
function DealCardView({ deal, dragging = false, withActions = false }: { deal: KanbanDeal; dragging?: boolean; withActions?: boolean }) {
  const counterpart = deal.client?.name ?? deal.lead?.name;
  return (
    <div className={cn("rounded-control border border-line bg-panel p-3 shadow-xs", dragging && "shadow-pop ring-1 ring-gold-mark")}>
      <Link href={`/crm/oportunidades/${deal.id}`} className={cn("block text-sm font-medium text-ink hover:underline", withActions && "pr-16")}
        draggable={false}>
        {deal.title}
      </Link>
      <p className="mt-0.5 truncate text-xs text-ink-3">
        {formatCode("OP", deal.number)}
        {counterpart ? ` · ${counterpart}` : ""}
        {deal.lead && !deal.client ? " (lead)" : ""}
      </p>
      <div className="mt-2 flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-ink tabular-nums">{formatCurrency(deal.value)}</span>
        <span className="truncate text-ink-3">{deal.owner?.name ?? "Sem responsável"}</span>
      </div>
      {deal.expectedCloseDate ? (
        <p className="mt-1 inline-flex items-center gap-1 text-xs text-ink-3">
          <CalendarDays className="size-3" aria-hidden /> Previsão {formatDateOnly(deal.expectedCloseDate)}
        </p>
      ) : null}
    </div>
  );
}

function SortableDealCard({
  deal,
  canMove,
  columns,
  currentStageId,
  onMoveTo,
}: {
  deal: KanbanDeal;
  canMove: boolean;
  columns: KanbanColumn[];
  currentStageId: string;
  onMoveTo: (dealId: string, stageId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: deal.id, disabled: !canMove });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("group relative motion-reduce:transition-none", isDragging && "opacity-40")}
    >
      <DealCardView deal={deal} withActions={canMove} />
      {canMove ? (
        <div className="absolute top-2 right-2 flex items-center gap-0.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon-sm" variant="ghost" aria-label={`Mover "${deal.title}" para outra etapa`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Mover para</DropdownMenuLabel>
              {columns
                .filter((column) => column.id !== currentStageId)
                .map((column) => (
                  <DropdownMenuItem key={column.id} onSelect={() => onMoveTo(deal.id, column.id)}>
                    <span aria-hidden className={cn("size-2 rounded-full", stageDotClass(column.color))} />
                    {column.name}
                  </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Arrastar "${deal.title}"`}
            className="flex size-7 cursor-grab touch-none items-center justify-center rounded-md text-ink-3 hover:bg-panel-2 hover:text-ink active:cursor-grabbing"
          >
            <GripVertical className="size-4" aria-hidden />
          </button>
        </div>
      ) : null}
    </li>
  );
}

function ColumnBody({ column, children }: { column: KanbanColumn; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  return (
    <ul
      ref={setNodeRef}
      aria-label={`Oportunidades em ${column.name}`}
      className={cn(
        "flex min-h-24 flex-1 flex-col gap-2 overflow-y-auto p-2 transition-colors motion-reduce:transition-none",
        isOver && "bg-gold-soft/60",
      )}
    >
      {children}
    </ul>
  );
}

export function KanbanBoard({ columns, canMove, closedDays }: { columns: KanbanColumn[]; canMove: boolean; closedDays: number }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  // Estado local derivado das colunas do servidor; ressincroniza quando novas colunas chegam (router.refresh).
  const [source, setSource] = useState(columns);
  const [items, setItems] = useState<Items>(() => buildItems(columns));
  if (source !== columns) {
    setSource(columns);
    setItems(buildItems(columns));
  }
  const deals = buildDeals(columns);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<{ items: Items; stageId: string } | null>(null);
  const [pendingLoss, setPendingLoss] = useState<PendingMove | null>(null);
  const [lossReason, setLossReason] = useState("");
  const [lossError, setLossError] = useState<string>();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const columnById = new Map(columns.map((column) => [column.id, column]));
  const findContainer = (id: UniqueIdentifier, state: Items = items): string | undefined => {
    const key = String(id);
    if (key in state) return key;
    return Object.keys(state).find((stageId) => state[stageId]?.includes(key));
  };
  const labelFor = (id: UniqueIdentifier) => deals.get(String(id))?.title ?? columnById.get(String(id))?.name ?? "";

  function commit(move: PendingMove & { lostReason?: string }, previous: Items) {
    const stageName = columnById.get(move.stageId)?.name ?? "";
    startTransition(async () => {
      const result = await moveDealAction(move.dealId, move);
      if (result.ok) {
        handleActionResult(result, undefined, result.data.stageChanged ? { success: `Oportunidade movida para ${stageName}.` } : {});
        router.refresh();
      } else {
        handleActionResult(result);
        setItems(previous);
      }
    });
  }

  function requestMove(move: PendingMove, previous: Items, originStageId: string) {
    const target = columnById.get(move.stageId);
    if (target?.kind === "LOST" && move.stageId !== originStageId) {
      setLossReason("");
      setLossError(undefined);
      setSnapshot({ items: previous, stageId: originStageId });
      setPendingLoss(move);
      return;
    }
    commit(move, previous);
  }

  /** Alternativa ao arrastar (teclado, leitores de tela e telas de toque): envia o cartão ao fim da coluna. */
  function moveTo(dealId: string, stageId: string) {
    const origin = findContainer(dealId);
    if (!origin) return;
    const previous = items;
    const target = (items[stageId] ?? []).filter((id) => id !== dealId);
    const next = { ...items, [origin]: (items[origin] ?? []).filter((id) => id !== dealId), [stageId]: [...target, dealId] };
    setItems(next);
    requestMove({ dealId, stageId, afterId: target.at(-1) ?? null, beforeId: null }, previous, origin);
  }

  function onDragStart({ active }: DragStartEvent) {
    const stageId = findContainer(active.id);
    if (!stageId) return;
    setActiveId(String(active.id));
    setSnapshot({ items, stageId });
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    setItems((prev) => {
      const from = findContainer(active.id, prev);
      const to = findContainer(over.id, prev);
      if (!from || !to || from === to) return prev;
      const toItems = prev[to] ?? [];
      const overIndex = toItems.indexOf(String(over.id));
      const index = String(over.id) in prev || overIndex < 0 ? toItems.length : overIndex;
      return {
        ...prev,
        [from]: (prev[from] ?? []).filter((id) => id !== active.id),
        [to]: [...toItems.slice(0, index), String(active.id), ...toItems.slice(index)],
      };
    });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    const origin = snapshot;
    const container = findContainer(active.id);
    if (!origin || !over || !container) {
      if (origin) setItems(origin.items);
      return;
    }
    let list = items[container] ?? [];
    const activeIndex = list.indexOf(String(active.id));
    const overIndex = list.indexOf(String(over.id));
    if (overIndex >= 0 && activeIndex !== overIndex) {
      list = arrayMove(list, activeIndex, overIndex);
      setItems({ ...items, [container]: list });
    }
    const index = list.indexOf(String(active.id));
    const unchanged = container === origin.stageId && (origin.items[container] ?? []).indexOf(String(active.id)) === index;
    if (unchanged) return;
    requestMove(
      { dealId: String(active.id), stageId: container, afterId: list[index - 1] ?? null, beforeId: list[index + 1] ?? null },
      origin.items,
      origin.stageId,
    );
  }

  function confirmLoss(event: FormEvent) {
    event.preventDefault();
    if (!pendingLoss) return;
    if (!lossReason.trim()) {
      setLossError("Informe o motivo da perda.");
      return;
    }
    commit({ ...pendingLoss, lostReason: lossReason.trim() }, snapshot?.items ?? items);
    setPendingLoss(null);
  }

  function cancelLoss() {
    if (snapshot) setItems(snapshot.items);
    setPendingLoss(null);
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Oportunidade "${labelFor(active.id)}" selecionada.`,
    onDragOver: ({ active, over }) =>
      over ? `"${labelFor(active.id)}" sobre ${columnById.has(String(over.id)) ? `a coluna ${labelFor(over.id)}` : `"${labelFor(over.id)}"`}.` : undefined,
    onDragEnd: ({ active, over }) => (over ? `"${labelFor(active.id)}" solta.` : `"${labelFor(active.id)}" voltou ao lugar.`),
    onDragCancel: ({ active }) => `Movimento de "${labelFor(active.id)}" cancelado.`,
  };

  const activeDeal = activeId ? deals.get(activeId) : undefined;

  return (
    <>
      <DndContext
        id="pipeline-kanban"
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setActiveId(null);
          if (snapshot) setItems(snapshot.items);
        }}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable: "Para mover, pressione espaço ou Enter, use as setas e pressione espaço ou Enter para soltar. Esc cancela.",
          },
        }}
      >
        <div className="flex gap-3 overflow-x-auto pb-2">
          {columns.map((column) => {
            const ids = items[column.id] ?? [];
            const total = ids.reduce((sum, id) => sum + (deals.get(id)?.value ?? 0), 0);
            return (
              <section
                key={column.id}
                aria-labelledby={`coluna-${column.id}`}
                className="flex max-h-[calc(100dvh-13rem)] w-72 shrink-0 flex-col rounded-surface border border-line bg-panel-2"
              >
                <header className="border-b border-line-soft px-3 py-2.5">
                  <h2 id={`coluna-${column.id}`} className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <span aria-hidden className={cn("size-2 shrink-0 rounded-full", stageDotClass(column.color))} />
                    <span className="truncate">{column.name}</span>
                    <span className="ml-auto rounded-full bg-panel px-1.5 text-xs font-medium text-ink-2 tabular-nums">{ids.length}</span>
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-3 tabular-nums">
                    {formatCurrency(total)}
                    {column.kind !== "OPEN" ? ` · últimos ${closedDays} dias` : ""}
                  </p>
                </header>
                <SortableContext id={column.id} items={ids} strategy={verticalListSortingStrategy}>
                  <ColumnBody column={column}>
                    {ids.length === 0 ? (
                      <li className="rounded-control border border-dashed border-line px-3 py-4 text-center text-xs text-ink-3">Nenhuma oportunidade</li>
                    ) : null}
                    {ids.map((id) => {
                      const deal = deals.get(id);
                      return deal ? (
                        <SortableDealCard key={id} deal={deal} canMove={canMove} columns={columns} currentStageId={column.id} onMoveTo={moveTo} />
                      ) : null;
                    })}
                  </ColumnBody>
                </SortableContext>
              </section>
            );
          })}
        </div>
        <DragOverlay dropAnimation={null}>{activeDeal ? <DealCardView deal={activeDeal} dragging withActions /> : null}</DragOverlay>
      </DndContext>

      <Dialog open={pendingLoss !== null} onOpenChange={(open) => !open && cancelLoss()}>
        <DialogContent>
          <DialogHeader title="Registrar perda" description="O motivo fica no histórico da oportunidade e alimenta os relatórios." />
          <form onSubmit={confirmLoss} noValidate>
            <DialogBody>
              <FormField label="Motivo da perda" error={lossError} required>
                {(control) => <Textarea {...control} value={lossReason} onChange={(event) => setLossReason(event.target.value)} rows={3} maxLength={500} />}
              </FormField>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={cancelLoss}>
                Cancelar
              </Button>
              <Button type="submit" variant="danger">
                Marcar como perdida
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
