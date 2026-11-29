// Tính toán thuần (không import DB) cho xu hướng điểm kỷ luật — phỏng theo computeIncomeExpenseTrend
// trong lib/finance.ts, nhưng mỗi ô là tổng điểm kiếm được riêng trong kỳ đó (không cộng dồn qua các kỳ).
import { addDays, startOfWeek, type ISODate } from "./dates";

export type DisciplineTxLike = { occurredAt: string; points: number };

/** `count` nhãn "YYYY-MM" kết thúc ở tháng của `today`, cũ → mới. */
function lastMonthLabels(today: ISODate, count: number): string[] {
  const [y, m] = today.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(y!, m! - 1 - (count - 1 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

/** Xu hướng điểm kỷ luật theo ngày (5 ô), tuần (12 ô) hoặc tháng (12 ô), cũ → mới.
 * Mỗi ô là tổng điểm phát sinh riêng trong kỳ đó — không cộng dồn từ các kỳ trước. */
export function computeDisciplinePointsTrend(
  transactions: DisciplineTxLike[],
  timezone: string,
  unit: "day" | "week" | "month",
  weekStartsOn: number,
  today: ISODate,
): { label: string; value: number }[] {
  let labels: string[];
  if (unit === "day") {
    labels = Array.from({ length: 5 }, (_, i) => addDays(today, i - 4));
  } else if (unit === "week") {
    const thisWeek = startOfWeek(today, weekStartsOn);
    labels = Array.from({ length: 12 }, (_, i) =>
      addDays(thisWeek, (i - 11) * 7),
    );
  } else {
    labels = lastMonthLabels(today, 12);
  }

  const buckets = new Map(labels.map((label) => [label, 0]));
  for (const t of transactions) {
    const date = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(t.occurredAt));
    const key =
      unit === "day"
        ? date
        : unit === "week"
          ? startOfWeek(date, weekStartsOn)
          : date.slice(0, 7);
    if (buckets.has(key)) buckets.set(key, buckets.get(key)! + t.points);
  }
  return labels.map((label) => ({ label, value: buckets.get(label)! }));
}
