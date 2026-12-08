"use client";
import { useState } from "react";
import { Activity } from "lucide-react";
import { TrendLineChart } from "@/components/ui/trend-line-chart";
import {
  computeDisciplinePointsTrend,
  type DisciplineTxLike,
} from "@/lib/journey-trend";
import type { ISODate } from "@/lib/dates";

const UNIT_LABEL = { day: "Ngày", week: "Tuần", month: "Tháng" } as const;

function formatSignedPoints(v: number): string {
  const r = Math.round(v);
  return `${r > 0 ? "+" : ""}${r}`;
}

function formatBucketLabel(
  label: string,
  unit: "day" | "week" | "month",
): string {
  if (unit === "month") {
    // Viết tắt "T{n}" thay vì "Tháng {n}" — đủ ngắn để không bị chồng chữ khi hiện đủ 12 cột trên
    // màn hình hẹp (mobile).
    const [, month] = label.split("-");
    return `T${Number(month)}`;
  }
  const [, month, day] = label.split("-");
  return `${day}/${month}`;
}

/** Xu hướng điểm kỷ luật kiếm được theo từng kỳ (ngày/tuần/tháng riêng biệt, không cộng dồn),
 * đặt ngay dưới khối 4 ô "Chỉ số hành trình" trên trang Hành trình 180 ngày. */
export function JourneyDisciplineTrend({
  transactions,
  timezone,
  weekStartsOn,
  today,
}: {
  transactions: DisciplineTxLike[];
  timezone: string;
  weekStartsOn: number;
  today: ISODate;
}) {
  const [unit, setUnit] = useState<"day" | "week" | "month">("day");

  const buckets = computeDisciplinePointsTrend(
    transactions,
    timezone,
    unit,
    weekStartsOn,
    today,
  );
  const data = buckets.map((b) => ({
    label: formatBucketLabel(b.label, unit),
    value: b.value,
  }));
  const current = data.length > 0 ? data[data.length - 1].value : 0;
  const previous = data.length > 1 ? data[data.length - 2].value : null;
  const deltaText =
    previous === null
      ? null
      : `${formatSignedPoints(current - previous)} điểm so với kỳ trước`;

  return (
    <section className="card" aria-labelledby="journey-discipline-trend">
      <div className="mb-3 flex items-start justify-between gap-3">
        <h2
          id="journey-discipline-trend"
          className="card-title flex items-center gap-2 text-lg"
        >
          <Activity className="size-5 text-muted" aria-hidden /> Xu hướng điểm
          kỷ luật
        </h2>
        <div className="inline-flex gap-1 rounded-full border border-line bg-surface p-1 text-xs font-medium">
          {(["day", "week", "month"] as const).map((u) => (
            <button
              key={u}
              type="button"
              aria-pressed={unit === u}
              className={`rounded-full px-3 py-1 transition-colors ${unit === u ? "bg-ink text-bg" : "text-muted hover:text-ink"}`}
              onClick={() => setUnit(u)}
            >
              {UNIT_LABEL[u]}
            </button>
          ))}
        </div>
      </div>
      <p className="tabular text-2xl font-semibold">
        {formatSignedPoints(current)} điểm
      </p>
      {deltaText && (
        <p
          className="mt-0.5 text-xs tabular-nums"
          style={{ color: "var(--accent)" }}
        >
          {deltaText}
        </p>
      )}
      <div className="mt-3">
        <TrendLineChart
          data={data}
          color="var(--accent)"
          formatValue={formatSignedPoints}
        />
      </div>
    </section>
  );
}
