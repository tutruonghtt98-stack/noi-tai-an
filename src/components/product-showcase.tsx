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
        {/* Mockup laptop: viền màn hình + đế máy, ảnh chụp thật nằm trong khung màn hình. */}
        <div className="mx-auto w-full max-w-3xl">
          <div className="rounded-t-2xl border border-white/10 bg-[#1b1a18] p-2.5 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.8)] sm:p-3">
            <div className="overflow-hidden rounded-lg bg-black">
              <img key={current.key} src={current.src} alt={`Màn hình ${current.label}`} className="w-full" />
            </div>
          </div>
          <div className="relative h-4 rounded-b-xl bg-gradient-to-b from-[#2a2724] to-[#161412] sm:h-5">
            <div className="absolute left-1/2 top-0 h-1 w-24 -translate-x-1/2 rounded-b-md bg-black/40 sm:w-32" />
          </div>
          <div className="mx-auto h-1.5 w-[88%] rounded-b-2xl bg-[#100f0d] shadow-[0_18px_30px_-12px_rgb(0_0_0/0.6)]" />
        </div>
      </div>
    </div>
  );
}
