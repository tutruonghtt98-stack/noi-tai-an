"use client";
import { useTransition } from "react";
import { setLocaleCookie } from "@/actions/settings";
import { cn } from "@/lib/cn";

/** Nút đổi ngôn ngữ trên trang đăng nhập — viền và chữ trắng để nổi trên nền tối. */
export function LocaleSwitch({ locale }: { locale: "vi" | "en" }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex gap-2" aria-busy={pending}>
      {(["vi", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={locale === l}
          onClick={() => start(() => setLocaleCookie(l))}
          className={cn(
            "min-h-9 rounded-full border px-4 text-sm font-medium transition-colors",
            locale === l ? "border-white bg-white text-[#121212]" : "border-white/40 text-white hover:bg-white/10",
          )}
        >
          {l === "vi" ? "Tiếng Việt" : "English"}
        </button>
      ))}
    </div>
  );
}
