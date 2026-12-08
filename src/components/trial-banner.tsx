"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, X } from "lucide-react";
import { fmt } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/client";

const DISMISS_KEY = "trial-banner-dismissed";

/** Banner nhắc nâng cấp Pro trên Tổng quan — hiện cho mọi tài khoản chưa Pro (đếm ngày khi còn
 * trong 7 ngày dùng thử, đổi sang lời nhắc chung chung khi đã hết hạn/chưa có hạn dùng thử), và
 * nhớ việc đã đóng (localStorage) để không hiện lại phiền người dùng sau khi họ bấm X. */
export function TrialBanner({ daysLeft }: { daysLeft: number }) {
  const { t } = useI18n();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    setDismissed(window.localStorage.getItem(DISMISS_KEY) === "1");
  }, []);

  if (dismissed) return null;

  const inTrial = daysLeft > 0;
  const title = inTrial ? fmt(t.billing.trialBannerTitle, { n: daysLeft }) : t.billing.upgradeBannerTitle;
  const subtitle = inTrial ? t.billing.trialBannerSubtitle : t.billing.upgradeBannerSubtitle;

  return (
    <section className="card flex flex-wrap items-center justify-between gap-3 border-ochre/30 bg-ochre/10 xl:col-span-12" aria-label={title}>
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ochre/20 text-ochre-ink">
          <Clock className="size-4.5" aria-hidden />
        </span>
        <p className="text-sm">
          <span className="font-medium">{title}</span>
          <span className="text-ink-2"> | {subtitle}</span>
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Link href="/billing" className="btn btn-primary btn-sm">
          {t.billing.trialBannerCta} <span aria-hidden>→</span>
        </Link>
        <button
          type="button"
          className="icon-btn icon-btn-plain"
          aria-label={t.common.close}
          onClick={() => {
            window.localStorage.setItem(DISMISS_KEY, "1");
            setDismissed(true);
          }}
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </section>
  );
}
