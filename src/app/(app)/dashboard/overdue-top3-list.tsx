"use client";
import { useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { Empty } from "@/components/ui/empty";
import { Star } from "lucide-react";
import { WorkCardTrigger } from "@/app/(app)/workspace/work-card-trigger";
import { OverdueQuickAction } from "./overdue-quick-complete";

/** Danh sách việc quá hạn hiện thay cho Top 3 khi chưa chọn ưu tiên — ẩn ngay tại chỗ (không chờ
 * tải lại trang) khi bấm nút tròn, vì sau khi duyệt/gửi xem lại thẻ không còn ở cột Quá hạn nữa. */
export function OverdueTop3List({ cards }: { cards: { id: string; title: string; canApprove: boolean }[] }) {
  const { t } = useI18n();
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  const visible = cards.filter((c) => !hiddenIds.has(c.id));

  if (visible.length === 0) return <Empty icon={Star} text={t.dashboard.top3Empty} />;

  return (
    <>
      <p className="mb-3 text-sm text-danger">{t.dashboard.top3OverdueHint}</p>
      <ol className="space-y-2">
        {visible.map((c) => (
          <li key={c.id} className="flex min-h-14 items-center gap-3 rounded-2xl bg-surface-2 px-3">
            <OverdueQuickAction cardId={c.id} mode={c.canApprove ? "approve" : "review"} onDone={() => setHiddenIds((prev) => new Set(prev).add(c.id))} />
            <WorkCardTrigger cardId={c.id} className="min-w-0 flex-1 truncate text-left font-medium hover:underline" title={c.title}>
              {c.title}
            </WorkCardTrigger>
          </li>
        ))}
      </ol>
    </>
  );
}
