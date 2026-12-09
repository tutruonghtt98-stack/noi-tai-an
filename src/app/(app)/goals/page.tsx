import type { Metadata } from "next";
import Link from "next/link";
import { Target } from "lucide-react";
import { getOptionalUser } from "@/lib/session";
import { getI18n } from "@/lib/i18n";
import { getGoalOptions, getGoals, getHabitOptions, type GoalView } from "@/lib/queries";
import { GoalCard, NewGoalButton } from "@/components/goals";
import { periodLabel } from "@/lib/goal-format";
import { PageHeader } from "@/components/page-header";
import { Empty } from "@/components/ui/empty";
import { SegmentLinks } from "@/components/ui/segment-links";
import { todayISO } from "@/lib/dates";
import { demoUser, demoGoals, demoGoalOptions, demoHabitOptions } from "@/lib/demo";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata: Metadata = { title: "Mục tiêu" };

type H = "YEAR" | "QUARTER" | "MONTH" | "WEEK";
const HORIZONS: H[] = ["YEAR", "QUARTER", "MONTH", "WEEK"];

export default async function GoalsPage({ searchParams }: { searchParams: Promise<{ h?: string; y?: string }> }) {
  const authedUser = await getOptionalUser();
  const { t } = await getI18n();
  const user = authedUser ?? demoUser();
  const sp = await searchParams;
  const currentYear = Number(todayISO(user.timezone).slice(0, 4));
  const year = Number(sp.y) || currentYear;
  const horizon = HORIZONS.includes(sp.h as H) ? (sp.h as H) : undefined;

  const [goals, options, habitOptions] = authedUser
    ? await Promise.all([getGoals(authedUser, { year, horizon }), getGoalOptions(authedUser), getHabitOptions(authedUser)])
    : [demoGoals(year).filter((g) => !horizon || g.horizon === horizon), demoGoalOptions(), demoHabitOptions()];

  // Nhóm theo kỳ: Năm → từng Quý → từng Tháng
  const groups = new Map<string, GoalView[]>();
  for (const g of goals) {
    const key = `${g.horizon}:${g.quarter ?? 0}:${g.month ?? 0}:${g.weekStart ?? ""}`;
    groups.set(key, [...(groups.get(key) ?? []), g]);
  }
  const href = (h?: H, y = year) => `/goals?${new URLSearchParams({ ...(h ? { h } : {}), y: String(y) })}`;

  return (
    <>
      <PageHeader title={t.goals.title} subtitle={t.goals.subtitle} action={<NewGoalButton options={options} habitOptions={habitOptions} defaults={{ horizon: horizon ?? "YEAR", year }} />} />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <SegmentLinks
          ariaLabel={t.goals.fields.horizon}
          active={horizon ?? "ALL"}
          items={[{ value: "ALL", label: t.goals.all, href: href() }, ...HORIZONS.map((h) => ({ value: h, label: t.goals.horizon[h], href: href(h) }))]}
        />
        <nav className="segmented" aria-label={t.goals.fields.year}>
          {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
            <Link key={y} href={href(horizon, y)} aria-current={year === y ? "page" : undefined} className="tabular">
              {y}
            </Link>
          ))}
        </nav>
      </div>

      {goals.length === 0 ? (
        <div className="card">
          <Empty icon={Target} text={t.goals.empty}>
            <NewGoalButton options={options} habitOptions={habitOptions} defaults={{ horizon: horizon ?? "YEAR", year }} label={t.goals.emptyCta} />
          </Empty>
        </div>
      ) : (
        <div className="space-y-10">
          {[...groups.entries()].map(([key, list]) => (
            <section key={key} aria-label={periodLabel(list[0]!, t)}>
              <h2 className="mb-4 flex items-center gap-3 text-sm font-semibold uppercase tracking-[0.14em] text-muted">
                {t.goals.horizon[list[0]!.horizon]} · {periodLabel(list[0]!, t)}
                <span className="h-px flex-1 bg-line" aria-hidden />
              </h2>
              <div className="grid grid-cols-1 gap-[var(--gap)] sm:grid-cols-2 xl:grid-cols-3">
                {list.map((g) => (
                  <GoalCard key={g.id} goal={g} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
