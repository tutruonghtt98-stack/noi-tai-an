"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Calendar, CheckCircle2, Circle, Clock, Eye, Flag, GripVertical, type LucideIcon } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { useAction } from "@/lib/use-action";
import { fmt } from "@/lib/i18n/format";
import { cn } from "@/lib/cn";
import { moveWorkCard, reorderWorkCards } from "@/actions/work";
import { reorderIds } from "@/lib/work-view";
import { AvatarStack } from "@/components/ui/avatar-stack";
import { StaggerReveal } from "@/components/ui/stagger-reveal";
import { daysBetween, isoInZone, todayISO } from "@/lib/dates";
import { CardModal, type SerializedCard } from "./card-modal";
import { AdvanceQuickAction } from "./advance-quick-action";
import type { MemberOption } from "./assignee-picker";
import type { Dict } from "@/lib/i18n/vi";

export type SerializedList = { id: string; name: string; color: string; cards: SerializedCard[] };

export const DOT: Record<string, string> = { muted: "bg-muted", mist: "bg-mist", ochre: "bg-ochre", jade: "bg-jade", danger: "bg-danger" };

export type WorkCardPriority = "LOW" | "NORMAL" | "URGENT";
export const PRIORITY_BADGE_CLASS: Record<WorkCardPriority, string> = {
  LOW: "bg-jade/15 text-jade-ink",
  NORMAL: "bg-ochre/15 text-ochre-ink",
  URGENT: "bg-danger/15 text-danger",
};
export const PRIORITY_ICON: Record<WorkCardPriority, LucideIcon> = {
  LOW: Flag,
  NORMAL: Flag,
  URGENT: Flag,
};
export const PRIORITY_TEXT_CLASS: Record<WorkCardPriority, string> = {
  LOW: "text-jade-ink",
  NORMAL: "text-ochre-ink",
  URGENT: "text-danger",
};

export const STATUS_BADGE_CLASS: Record<string, string> = {
  muted: "bg-muted text-[#f3f0e9]",
  mist: "bg-mist text-mist-ink",
  ochre: "bg-ochre text-ochre-ink",
  jade: "bg-jade text-jade-ink",
  danger: "bg-danger text-[#f3f0e9]",
};
export const STATUS_BORDER_CLASS: Record<string, string> = {
  muted: "border-muted/40",
  mist: "border-mist/50",
  ochre: "border-ochre/50",
  jade: "border-jade/50",
  danger: "border-danger/40",
};
export const STATUS_TEXT_CLASS: Record<string, string> = {
  listToDo: "text-ink-2",
  listInProgress: "text-mist-ink",
  listReview: "text-ochre-ink",
  listDone: "text-jade-ink",
  listOverdue: "text-danger",
};
export const STATUS_ICON: Record<string, LucideIcon> = {
  listToDo: Circle,
  listInProgress: Clock,
  listReview: Eye,
  listDone: CheckCircle2,
  listOverdue: AlertCircle,
};

export function dueLabel(w: Dict["work"]["workspace"], due: string | null, timezone: string) {
  if (!due) return null;
  const diffDays = daysBetween(todayISO(timezone), isoInZone(new Date(due), timezone));
  if (diffDays === 0) return w.dueToday;
  if (diffDays > 0) return fmt(w.dueIn, { n: diffDays });
  return fmt(w.overdue, { n: Math.abs(diffDays) });
}

/** Thẻ ở cột nào thì bấm nút tròn sẽ tự chuyển sang bước kế tiếp của quy trình — ẩn ở Hoàn thành
 * (không còn bước sau) và ở Xem lại chỉ hiện với người được duyệt (chủ bảng/người duyệt), vì bước
 * kế tiếp từ Xem lại là duyệt vào Hoàn thành. */
function canAdvanceFrom(listName: string | undefined, canApprove: boolean) {
  if (!listName || listName === "listDone") return false;
  if (listName === "listReview") return canApprove;
  return true;
}

export function CardBody({ w, card, timezone, listName }: { w: Dict["work"]["workspace"]; card: SerializedCard; timezone: string; listName?: string }) {
  const total = card.checklist.length;
  const done = card.checklist.filter((c) => c.done).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const due = dueLabel(w, card.dueDate, timezone);
  const PriorityIcon = PRIORITY_ICON[card.priority];
  const priorityLabel: Record<WorkCardPriority, string> = { LOW: w.priorityLow, NORMAL: w.priorityNormal, URGENT: w.priorityUrgent };
  return (
    <div>
      <div className="flex items-center gap-1.5">
        {/* Lane rộng cố định bằng đúng nút tròn, luôn chiếm chỗ kể cả khi ẩn nút — để mô tả/hạn
           chót bên dưới (thụt vào cùng khoảng, xem pl bên dưới) luôn thẳng hàng với tên thẻ. */}
        <div className="flex size-4 shrink-0 items-center justify-center">{canAdvanceFrom(listName, card.canApprove) && <AdvanceQuickAction cardId={card.id} />}</div>
        <p className="min-w-0 flex-1 truncate font-medium leading-snug">{card.title}</p>
        <PriorityIcon className={cn("size-3.5 shrink-0 fill-current", PRIORITY_TEXT_CLASS[card.priority])} aria-label={priorityLabel[card.priority]} />
      </div>
      <div className="pl-[1.375rem]">
        {card.description && <p className="mt-1 truncate text-xs text-muted">{card.description}</p>}
        {total > 0 && (
          <div className="mt-2">
            <p className="tabular text-xs text-muted">
              {done}/{total}
            </p>
            <div className="progress mt-1">
              <span style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-xs text-muted">
            <Calendar className="size-3.5 shrink-0" aria-hidden />
            {due ?? w.noDue}
          </span>
          {card.assignees.length > 0 && (
            <AvatarStack people={card.assignees.map((a) => ({ name: a.name ?? a.email }))} size={24} moreLabel={w.moreAssigneesLabel} />
          )}
        </div>
      </div>
    </div>
  );
}

type PendingDrag = { card: SerializedCard; fromListId: string; startX: number; startY: number; offsetX: number; offsetY: number; width: number };
type ActiveDrag = { card: SerializedCard; x: number; y: number; width: number };

export function KanbanBoard({
  lists,
  boardListsByBoardId,
  canManageByBoardId,
  teams = [],
  members = [],
  openCardId,
  timezone,
}: {
  lists: SerializedList[];
  boardListsByBoardId: Record<string, { id: string; name: string }[]>;
  canManageByBoardId: Record<string, boolean>;
  teams?: { id: string; name: string }[];
  members?: MemberOption[];
  /** Id thẻ cần tự mở popup ngay khi vào trang (vd: bấm "Mở" từ thông báo bình luận). */
  openCardId?: string;
  timezone: string;
}) {
  const { t } = useI18n();
  const w = t.work.workspace;
  const { exec } = useAction();
  const router = useRouter();
  const pending = useRef<PendingDrag | null>(null);
  const [drag, setDrag] = useState<ActiveDrag | null>(null);
  const [overListId, setOverListId] = useState<string | null>(null);
  const [openCard, setOpenCard] = useState<{ card: SerializedCard; listId: string } | null>(null);

  useEffect(() => {
    if (!openCardId) return;
    for (const list of lists) {
      const card = list.cards.find((c) => c.id === openCardId);
      if (card) {
        setOpenCard({ card, listId: card.listId });
        break;
      }
    }
    const url = new URL(window.location.href);
    url.searchParams.delete("card");
    router.replace(url.pathname + url.search, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCardId]);

  const boardListsRaw = (openCard && boardListsByBoardId[openCard.card.boardId]) || [];
  const boardLists = boardListsRaw.map((l) => ({ id: l.id, name: w[l.name as keyof typeof w] ?? l.name, rawName: l.name }));
  const doneListId = boardListsRaw.find((l) => l.name === "listDone")?.id;
  const reviewListId = boardListsRaw.find((l) => l.name === "listReview")?.id;
  const canDelete = openCard ? (canManageByBoardId[openCard.card.boardId] ?? false) : true;

  const resetDrag = () => {
    pending.current = null;
    setDrag(null);
    setOverListId(null);
  };

  const onCardPointerDown = (e: React.PointerEvent<HTMLDivElement>, card: SerializedCard, listId: string) => {
    if (e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    pending.current = { card, fromListId: listId, startX: e.clientX, startY: e.clientY, offsetX: e.clientX - rect.left, offsetY: e.clientY - rect.top, width: rect.width };
  };

  const onCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pending.current;
    if (!p) return;
    const dx = e.clientX - p.startX;
    const dy = e.clientY - p.startY;
    if (!drag) {
      if (Math.hypot(dx, dy) < 5) return;
      setDrag({ card: p.card, x: e.clientX - p.offsetX, y: e.clientY - p.offsetY, width: p.width });
    } else {
      setDrag((d) => d && { ...d, x: e.clientX - p.offsetX, y: e.clientY - p.offsetY });
    }
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const listEl = (el as HTMLElement | null)?.closest<HTMLElement>("[data-list-id]");
    const hoveredId = listEl?.dataset.listId ?? null;
    // Người/team được cấp quyền không được kéo thẻ thẳng vào Hoàn thành — phải qua Xem lại rồi chủ bảng/người duyệt duyệt.
    const hoveredIsDone = hoveredId === "listDone";
    setOverListId(hoveredIsDone && !p.card.canApprove ? null : hoveredId);
  };

  const onCardPointerUp = (e: React.PointerEvent<HTMLDivElement>, card: SerializedCard, listId: string) => {
    const p = pending.current;
    const wasDragging = !!drag;
    if (wasDragging && overListId && overListId !== p?.fromListId) {
      const realTargetId = boardListsByBoardId[card.boardId]?.find((l) => l.name === overListId)?.id;
      if (realTargetId) exec(() => moveWorkCard(card.id, realTargetId));
    } else if (wasDragging && overListId && overListId === p?.fromListId) {
      const column = lists.find((l) => l.id === listId);
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const targetEl = (el as HTMLElement | null)?.closest<HTMLElement>("[data-card-id]");
      const targetId = targetEl?.dataset.cardId;
      if (column && targetEl && targetId && targetId !== card.id) {
        const rect = targetEl.getBoundingClientRect();
        const position = e.clientY > rect.top + rect.height / 2 ? "after" : "before";
        const next = reorderIds(column.cards.map((c) => c.id), card.id, targetId, position);
        exec(() => reorderWorkCards(next));
      }
    } else if (!wasDragging) {
      setOpenCard({ card, listId });
    }
    resetDrag();
  };

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StaggerReveal slide={{ direction: "up", offset: 16 }} holdDelay={70}>
        {lists.map((list) => {
          const Icon = STATUS_ICON[list.name] ?? undefined;
          return (
          <div
            key={list.id}
            data-list-id={list.id}
            className={cn(
              "wsx-col flex min-w-0 flex-col gap-3 p-3 transition-colors",
              list.color === "danger" && "border-danger/40 bg-danger/5",
              overListId === list.id && drag && "ring-2 ring-inset ring-ink/20",
            )}
          >
            <div className="flex items-center justify-between gap-2 px-1">
              <span className={cn("badge inline-flex items-center gap-1.5", STATUS_BADGE_CLASS[list.color])}>
                {Icon && <Icon className="size-3.5" aria-hidden />}
                {w[list.name as keyof typeof w] ?? list.name}
                <span className="tabular">{list.cards.length}</span>
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {list.cards.length === 0 ? (
                <p className={cn("rounded-xl px-2 py-3 text-center text-sm text-muted", overListId === list.id && drag && "border border-dashed border-ink/25")}>
                  {overListId === list.id && drag ? w.dropHint : w.emptyList}
                </p>
              ) : (
                list.cards.map((card) => {
                  const isDraggingThis = drag?.card.id === card.id;
                  const locked = list.name === "listDone" && !card.canApprove;
                  return (
                    <div
                      key={card.id}
                      data-card-id={card.id}
                      role="button"
                      tabIndex={0}
                      onPointerDown={(e) => !locked && onCardPointerDown(e, card, list.id)}
                      onPointerMove={onCardPointerMove}
                      onPointerUp={(e) => onCardPointerUp(e, card, list.id)}
                      onPointerCancel={resetDrag}
                      style={{ touchAction: "none" }}
                      className={cn(
                        "group w-full p-3 text-left transition-colors",
                        locked ? "cursor-pointer" : "cursor-grab active:cursor-grabbing",
                        isDraggingThis ? "rounded-lg border-2 border-dashed border-ink/25 bg-surface-2/70 shadow-none" : "wsx-item",
                      )}
                    >
                      <div className={isDraggingThis ? "invisible" : undefined}>
                        <div className="mb-1 flex items-center justify-between">
                          <GripVertical className="size-3.5 shrink-0 text-muted" aria-label={w.dragHandleLabel} />
                        </div>
                        <CardBody w={w} card={card} timezone={timezone} listName={list.name} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
          );
        })}
        </StaggerReveal>
      </div>

      {drag && (
        <div
          className="pointer-events-none fixed z-[60] rounded-2xl bg-surface p-3 shadow-pop"
          style={{ left: drag.x, top: drag.y, width: drag.width, transform: "rotate(-3deg) scale(1.03)" }}
        >
          <CardBody w={w} card={drag.card} timezone={timezone} />
        </div>
      )}

      <CardModal
        open={!!openCard}
        card={openCard?.card ?? null}
        listId={openCard?.listId ?? ""}
        lists={boardLists}
        teams={teams}
        members={members}
        reviewListId={reviewListId}
        doneListId={doneListId}
        onClose={() => setOpenCard(null)}
        canDelete={canDelete}
        timezone={timezone}
      />
    </>
  );
}
