"use client";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";

export type FilterOption = {
  value: string;
  label: string;
  /** Icon hiển thị bên trái mỗi dòng — ví dụ icon trạng thái (Cần làm/Đang làm...). */
  icon?: LucideIcon;
  /** Ảnh đại diện (vd. ảnh Google của người phụ trách) — ưu tiên hơn icon nếu có cả hai. */
  avatarName?: string | null;
  avatarImage?: string | null;
};

/** Ô lọc kiểu CategoryCombobox bên Tài chính (nút giống input + mũi tên, danh sách có icon/avatar
 * bên trái + dấu tick bên phải khi đang chọn) — không cần gõ tìm/thêm mới như bên đó, chỉ chọn 1
 * trong các lựa chọn cố định. */
export function FilterSelect({
  value,
  onChange,
  placeholder,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  options: FilterOption[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const selected = options.find((o) => o.value === value);

  return (
    <div ref={ref} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="input flex min-h-9 items-center py-1.5 pr-9 text-left"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="truncate">{selected?.label ?? placeholder}</span>
      </button>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
      {open && (
        <ul role="listbox" className="rise absolute z-50 mt-1.5 max-h-72 w-full min-w-max overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-pop">
          <li>
            <button
              type="button"
              role="option"
              aria-selected={!value}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-surface-2"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
            >
              <span className="flex-1 truncate font-medium">{placeholder}</span>
              {!value && <Check className="size-3.5 shrink-0" aria-hidden />}
            </button>
          </li>
          {options.map((o) => {
            const selectedRow = o.value === value;
            return (
              <li key={o.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selectedRow}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-surface-2"
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                >
                  {o.avatarImage !== undefined ? (
                    <Avatar name={o.avatarName ?? o.label} image={o.avatarImage} size={20} />
                  ) : o.icon ? (
                    <o.icon className={cn("size-4 shrink-0 text-muted")} aria-hidden />
                  ) : null}
                  <span className="flex-1 truncate font-medium">{o.label}</span>
                  {selectedRow && <Check className="size-3.5 shrink-0" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
