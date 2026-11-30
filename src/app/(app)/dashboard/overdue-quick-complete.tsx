"use client";
import { useAction } from "@/lib/use-action";
import { completeWorkCardQuick, submitWorkCardForReview } from "@/actions/work";
import { useI18n } from "@/lib/i18n/client";

/** Nút tròn trước tên việc quá hạn (Top 3 hôm nay, khi chưa chọn ưu tiên nào) — chỉ một vòng tròn
 * trơn (không icon bên trong), ẩn ngay việc đó khỏi danh sách khi bấm xong (xem OverdueTop3List):
 * - "approve" (chủ bảng/người duyệt): duyệt thẳng vào Hoàn thành.
 * - "review" (người phụ trách thường): gửi sang Xem lại, chờ người duyệt — không được tự duyệt. */
export function OverdueQuickAction({ cardId, mode, onDone }: { cardId: string; mode: "approve" | "review"; onDone: () => void }) {
  const { t } = useI18n();
  const { exec, pending } = useAction();
  const w = t.work.workspace;

  const isApprove = mode === "approve";
  const label = isApprove ? w.markDone : w.submitForReview;

  return (
    <button
      type="button"
      className="size-8 shrink-0 rounded-full border border-line bg-surface transition-colors hover:border-success disabled:opacity-60"
      disabled={pending}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        exec(() => (isApprove ? completeWorkCardQuick(cardId) : submitWorkCardForReview(cardId)), {
          success: isApprove ? w.cardCompleted : w.cardSubmittedForReview,
          onSuccess: onDone,
        });
      }}
    />
  );
}
