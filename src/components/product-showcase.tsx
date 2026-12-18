"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";

const screens = [
  { key: "dashboard", label: "Tổng quan", src: "/screens/dashboard.png" },
  { key: "workflow", label: "Workspace", src: "/screens/workflow.png" },
  { key: "journey", label: "Hành trình 180 ngày", src: "/screens/journey.png" },
  { key: "finance", label: "Tài chính", src: "/screens/finance.png" },
] as const;

/** Giới thiệu sản phẩm bằng ảnh chụp thật, trình bày dạng thẻ tab. */
export function ProductShowcase() {
  const [active, setActive] = useState<(typeof screens)[number]["key"]>("dashboard");
  const current = screens.find((s) => s.key === active)!;

  return (
    <div className="mx-auto w-full max-w-4xl">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {screens.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setActive(s.key)}
            className={
              "rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.15em] transition-colors sm:text-sm " +
              (s.key === active
                ? "border-accent bg-accent text-black"
                : "border-white/15 bg-white/[0.05] text-white/60 hover:border-white/30 hover:text-white")
            }
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="mt-8">
        <img
          key={current.key}
          src={current.src}
          alt={`Màn hình ${current.label}`}
          className="w-full rounded-xl border border-white/10 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.8)]"
        />
      </div>
    </div>
  );
}
