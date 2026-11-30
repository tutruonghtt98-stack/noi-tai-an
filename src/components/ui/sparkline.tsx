"use client";
import { useState } from "react";
import { useId } from "react";

const SVG_WIDTH = 100;
const BAR_GAP_RATIO = 0.45;

/** Biểu đồ cột mini trong thẻ số liệu — cột gradient nhạt dần về đáy, giống TrendBarChart
 * (finance), thay cho biểu đồ đường trước đây để đồng bộ ngôn ngữ hình ảnh toàn app. */
export function Sparkline({
  data,
  color = "currentColor",
  height = 32,
}: {
  data: number[];
  color?: string;
  /** Chiều cao SVG (px) — wrapper co giãn theo cùng giá trị này. */
  height?: number;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const gradientId = useId();
  const values = data.filter((v) => Number.isFinite(v));
  if (values.length < 2) return null;

  const n = data.length;
  const maxValue = Math.max(1, ...data);
  const slotWidth = SVG_WIDTH / n;
  const barWidth = slotWidth * (1 - BAR_GAP_RATIO);
  const barOffset = (slotWidth - barWidth) / 2;
  const barRadius = Math.min(1.6, barWidth * 0.3);
  const barHeight = (v: number) => (maxValue > 0 ? (Math.max(0, v) / maxValue) * (height - 4) : 0);

  return (
    <div className="relative" onMouseLeave={() => setHovered(null)}>
      <svg viewBox={`0 0 ${SVG_WIDTH} ${height}`} className="w-full overflow-visible" style={{ height }} preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={1} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        {data.map((v, i) => {
          const h = barHeight(v);
          const x = i * slotWidth + barOffset;
          const y = height - h;
          const isCurrent = i === n - 1;
          return (
            <rect
              key={i}
              x={x}
              y={y}
              width={barWidth}
              height={h}
              rx={barRadius}
              ry={barRadius}
              fill={`url(#${gradientId})`}
              opacity={hovered === i ? 1 : isCurrent ? 0.9 : 0.5}
              onMouseEnter={() => setHovered(i)}
              style={{ cursor: "default" }}
            />
          );
        })}
      </svg>

      {hovered !== null && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-md border border-line bg-surface px-1.5 py-0.5 text-[0.6875rem] tabular-nums text-ink"
          style={{ left: `${((hovered + 0.5) / n) * 100}%`, top: 0 }}
        >
          {data[hovered]}
        </div>
      )}
    </div>
  );
}
