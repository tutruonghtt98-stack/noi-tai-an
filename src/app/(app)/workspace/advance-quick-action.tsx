"use client";
import { useAction } from "@/lib/use-action";
import { advanceWorkCardQuick } from "@/actions/work";
import { useI18n } from "@/lib/i18n/client";

/** Nút tròn trơn trước tên thẻ trên Kanban — bấm để tự chuyển thẻ sang bước tiếp theo (xem
 * advanceWorkCardQuick). Dừng sự kiện con trỏ/click để không mở modal hay bắt đầu kéo thẻ. */
export function AdvanceQuickAction({ cardId }: { cardId: string }) {
  const { t } = useI18n();
  const w = t.work.workspace;
  const { exec, pending } = useAction();

  return (
    <button
      type="button"
      className="size-4 shrink-0 rounded-full border border-line bg-surface transition-colors hover:border-success disabled:opacity-60"
      disabled={pending}
      aria-label={w.advanceCard}
      title={w.advanceCard}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        exec(() => advanceWorkCardQuick(cardId), { success: w.advanceCardDone });
      }}
    />
  );
}
