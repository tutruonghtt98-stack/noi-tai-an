"use client";
import { useMemo, useState } from "react";
import { CalendarDays, Filter, LayoutGrid } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/cn";
import { isoInZone, type ISODate } from "@/lib/dates";
import { timeRangeFor, type WorkTimeRange } from "@/lib/work-view";
import { ViewSwitcher } from "./view-switcher";
import { FilterSelect } from "./filter-select";
import { KanbanBoard, STATUS_ICON, type SerializedList } from "./kanban-board";
import { WorkListView } from "./work-list-view";
import { WorkCalendarView } from "./work-calendar-view";
import type { MemberOption } from "./assignee-picker";
import type { WorkView } from "@/lib/work-view";

const TIME_RANGES: WorkTimeRange[] = ["all", "today", "thisWeek", "lastWeek", "thisMonth", "lastMonth", "thisQuarter"];

/** Thanh lọc Workspace (thời gian + người thực hiện/trạng thái/dự án) phía trên 3 chế độ xem —
 * lọc thuần client-side trên dữ liệu đã tải, không gọi lại server. Mặc định "Hôm nay" để vừa vào
 * Workspace là thấy ngay việc hôm nay, các mốc khác chỉ để xem lại/nhìn rộng hơn khi cần. */
export function WorkspaceFilters({
  lists,
  boardListsByBoardId,
  canManageByBoardId,
  teams = [],
  members = [],
  timezone,
  today,
  weekStartsOn,
  openCardId,
  view,
  boardOptions,
}: {
  lists: SerializedList[];
  boardListsByBoardId: Record<string, { id: string; name: string }[]>;
  canManageByBoardId: Record<string, boolean>;
  teams?: { id: string; name: string }[];
  members?: MemberOption[];
  timezone: string;
  today: ISODate;
  weekStartsOn: number;
  openCardId?: string;
  view: WorkView;
  boardOptions: { id: string; name: string }[];
}) {
  const { t } = useI18n();
  const w = t.work.workspace;
  const [timeRange, setTimeRange] = useState<WorkTimeRange>("today");
  const [assigneeEmail, setAssigneeEmail] = useState("");
  const [status, setStatus] = useState("");
  const [boardId, setBoardId] = useState("");

  const timeLabel: Record<WorkTimeRange, string> = {
    all: w.filterTimeAll,
    today: w.filterTimeToday,
    thisWeek: w.filterTimeThisWeek,
    lastWeek: w.filterTimeLastWeek,
    thisMonth: w.filterTimeThisMonth,
    lastMonth: w.filterTimeLastMonth,
    thisQuarter: w.filterTimeThisQuarter,
  };

  const filteredLists = useMemo(() => {
    // "Hôm nay" không phải khoảng ngày thuần: việc trễ hạn CHƯA xong (còn ở cột Quá hạn/Cần
    // làm/Đang làm/Xem lại) vẫn phải hiện, không chỉ đúng hạn chót = hôm nay. Chỉ loại thẻ đã ở
    // cột Hoàn thành (xong từ trước, không còn là việc "của hôm nay" nữa).
    const range = timeRange === "today" ? null : timeRangeFor(timeRange, today, weekStartsOn);
    return lists.map((list) => {
      if (status && list.name !== status) return { ...list, cards: [] };
      const cards = list.cards.filter((card) => {
        if (boardId && card.boardId !== boardId) return false;
        if (assigneeEmail && !card.assignees.some((a) => a.email === assigneeEmail)) return false;
        if (timeRange === "today") {
          if (!card.dueDate) return false;
          const due = isoInZone(new Date(card.dueDate), timezone);
          if (due > today) return false;
          if (due < today && list.name === "listDone") return false;
        } else if (range) {
          if (!card.dueDate) return false;
          const due = isoInZone(new Date(card.dueDate), timezone);
          if (due < range.from || due > range.to) return false;
        }
        return true;
      });
      return { ...list, cards };
    });
  }, [lists, timeRange, assigneeEmail, status, boardId, today, weekStartsOn, timezone]);

  return (
    <div className="grid gap-4">
      <div className="wsx-panel grid gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold uppercase text-muted">
            <CalendarDays className="size-3.5" aria-hidden /> {w.filterTimeLabel}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {TIME_RANGES.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={timeRange === r}
                className={cn(
                  "rounded-full border px-3 py-1 text-sm transition-colors",
                  timeRange === r ? "border-transparent bg-jade text-[#1d1c1a]" : "border-line text-ink-2 hover:bg-surface-2",
                )}
                onClick={() => setTimeRange(r)}
              >
                {timeLabel[r]}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold uppercase text-muted">
            <Filter className="size-3.5" aria-hidden /> {w.filterLabel}
          </span>
          <FilterSelect
            value={assigneeEmail}
            onChange={setAssigneeEmail}
            placeholder={w.filterAllAssignees}
            options={members
              .filter((m) => m.email)
              .map((m) => ({ value: m.email!, label: m.name ?? m.email!, avatarName: m.name ?? m.email!, avatarImage: m.image ?? null }))}
          />
          <FilterSelect
            value={status}
            onChange={setStatus}
            placeholder={w.filterAllStatuses}
            options={lists.map((l) => ({ value: l.name, label: w[l.name as keyof typeof w] ?? l.name, icon: STATUS_ICON[l.name] }))}
          />
          <FilterSelect
            value={boardId}
            onChange={setBoardId}
            placeholder={w.filterAllProjects}
            options={boardOptions.map((b) => ({ value: b.id, label: b.name, icon: LayoutGrid }))}
          />
        </div>
      </div>

      <ViewSwitcher w={w} current={view} />
      {view === "kanban" ? (
        <KanbanBoard
          lists={filteredLists}
          boardListsByBoardId={boardListsByBoardId}
          canManageByBoardId={canManageByBoardId}
          teams={teams}
          members={members}
          timezone={timezone}
          openCardId={openCardId}
        />
      ) : view === "list" ? (
        <WorkListView
          lists={filteredLists}
          boardListsByBoardId={boardListsByBoardId}
          canManageByBoardId={canManageByBoardId}
          teams={teams}
          members={members}
          timezone={timezone}
          openCardId={openCardId}
        />
      ) : (
        <WorkCalendarView
          lists={filteredLists}
          boardListsByBoardId={boardListsByBoardId}
          canManageByBoardId={canManageByBoardId}
          teams={teams}
          members={members}
          timezone={timezone}
          today={today}
          weekStartsOn={weekStartsOn}
        />
      )}
    </div>
  );
}
