"use client";
import { useState } from "react";
import { History } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { getCompletedWorkCards } from "@/actions/work";
import { Modal } from "@/components/ui/modal";
import { Empty } from "@/components/ui/empty";
import { WorkCardTrigger } from "./work-card-trigger";

type CompletedCard = { id: string; title: string; completedAt: string; boardName: string };

/** Thẻ Hoàn thành cũ hơn 2 ngày tự ẩn khỏi Kanban/Danh sách/Lịch cho đỡ rối — nút này mở lại toàn
 * bộ lịch sử, bấm vào 1 việc mở đúng popup Chi tiết thẻ như ở Kanban. */
export function CompletedTasksButton() {
  const { t, locale } = useI18n();
  const w = t.work.workspace;
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [cards, setCards] = useState<CompletedCard[] | null>(null);

  const openModal = async () => {
    setOpen(true);
    if (cards) return;
    setLoading(true);
    const res = await getCompletedWorkCards();
    setLoading(false);
    if (res.ok) setCards(res.data);
  };

  return (
    <>
      <button type="button" className="btn btn-soft" onClick={openModal}>
        <History className="size-4" aria-hidden /> {w.completedTasks}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={w.completedTasks}>
        {loading ? (
          <p className="py-8 text-center text-sm text-muted">…</p>
        ) : !cards || cards.length === 0 ? (
          <Empty icon={History} text={w.completedTasksEmpty} />
        ) : (
          <ul className="max-h-[60vh] space-y-2 overflow-y-auto">
            {cards.map((c) => (
              <li key={c.id}>
                <WorkCardTrigger cardId={c.id} className="flex w-full items-center justify-between gap-3 rounded-2xl bg-surface-2 px-3 py-2.5 text-left hover:bg-surface-3">
                  <span className="min-w-0 flex-1 truncate font-medium">{c.title}</span>
                  <span className="shrink-0 text-xs text-muted">
                    {c.boardName} · {new Date(c.completedAt).toLocaleDateString(locale)}
                  </span>
                </WorkCardTrigger>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </>
  );
}
