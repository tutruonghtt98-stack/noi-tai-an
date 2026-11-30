"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { useAction } from "@/lib/use-action";
import { updateFocusMinutes } from "@/actions/settings";

/** Nút bút chì cạnh tiêu đề "Phiên tập trung" trên Dashboard — sửa nhanh số phút mặc định
 * của phiên tập trung mà không cần vào Cài đặt. Chỉ đổi field này, không đụng cả form hồ sơ. */
export function FocusDurationEdit({ focusMinutes }: { focusMinutes: number }) {
  const router = useRouter();
  const { t } = useI18n();
  const { exec, pending } = useAction();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(focusMinutes));
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!editing) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setEditing(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [editing]);

  const open = () => {
    setValue(String(focusMinutes));
    setEditing(true);
  };

  const save = () => {
    const minutes = Number(value);
    if (!Number.isInteger(minutes) || minutes < 5 || minutes > 180) return;
    exec(() => updateFocusMinutes(minutes), {
      success: t.focus.durationUpdated,
      onSuccess: () => {
        setEditing(false);
        router.refresh();
      },
    });
  };

  if (!editing) {
    return (
      <button type="button" className="icon-btn icon-btn-plain size-7" aria-label={t.focus.editDuration} title={t.focus.editDuration} onClick={open}>
        <Pencil className="size-3.5" aria-hidden />
      </button>
    );
  }

  return (
    <div ref={ref} className="flex items-center gap-1.5">
      <input
        type="number"
        min={5}
        max={180}
        className="input h-8 w-16 px-2 text-sm"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={pending}
        autoFocus
        aria-label={t.focus.duration}
      />
      <button type="button" className="icon-btn icon-btn-plain size-7" disabled={pending} onClick={save} aria-label={t.common.save} title={t.common.save}>
        <Check className="size-3.5" aria-hidden />
      </button>
      <button type="button" className="icon-btn icon-btn-plain size-7" disabled={pending} onClick={() => setEditing(false)} aria-label={t.common.cancel} title={t.common.cancel}>
        <X className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}
