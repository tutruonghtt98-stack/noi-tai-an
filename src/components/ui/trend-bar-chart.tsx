"use client";
import { useId, useState } from "react";
import { vnd } from "@/lib/billing";

const SVG_WIDTH = 100; // viewBox units; svg scales responsively via width=100%
const SVG_HEIGHT = 56;
const SVG_RENDER_HEIGHT = 120; // px
const BAR_GAP_RATIO = 0.72; // fraction of each slot's width used as gap — thin bars (~2.5x narrower than a 70%-wide bar)
const BAR_RADIUS_MAX = 1.6; // ~4px at typical rendered widths, capped so narrow bars don't turn into pills

/** Minimal bar chart for the split "stats left, chart right" trend cards: no axis, no
 * gridlines, no trend-line overlay — only thin flat-colored bars, the current (last)
 * period in full opacity and earlier ones lighter, plus a hover tooltip (dataviz's
 * mandatory interaction layer). */
export function TrendBarChart({ data, color }: { data: { label: string; value: number }[]; color: string }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const gradientId = useId();

  const n = data.length;
  const values = data.map((d) => d.value);
  const maxValue = Math.max(1, ...values);

  const slotWidth = n > 0 ? SVG_WIDTH / n : 0;
  const barWidth = slotWidth * (1 - BAR_GAP_RATIO);
  const barOffset = (slotWidth - barWidth) / 2;
  // Scale the corner radius down for narrow bars so it never exceeds half the bar's width
  // (which the SVG spec would clamp to a full pill) — keeps a subtle round top for any bar count.
  const barRadius = Math.min(BAR_RADIUS_MAX, barWidth * 0.3);

  const barHeight = (value: number) => (maxValue > 0 ? (value / maxValue) * (SVG_HEIGHT - 4) : 0);
  const barY = (value: number) => SVG_HEIGHT - barHeight(value);

  return (
    <div className="relative" style={{ height: SVG_RENDER_HEIGHT }}>
      <svg
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        width="100%"
        height={SVG_RENDER_HEIGHT}
        preserveAspectRatio="none"
        role="img"
        aria-label="Trend bar chart"
      >
        <defs>
          {/* Fades to transparent at the bottom (rather than a flat fill) so each bar
              reads as rising out of the card's own background, in both hover states. */}
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={1} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        {data.map((d, i) => {
          const h = Math.max(0, barHeight(d.value));
          const x = i * slotWidth + barOffset;
          const y = barY(d.value);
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
              opacity={hovered === i ? 1 : isCurrent ? 0.9 : 0.35}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              style={{ cursor: "pointer" }}
            />
          );
        })}
      </svg>

      {hovered !== null &&
        data[hovered] &&
        (() => {
          const left = ((hovered + 0.5) / n) * 100;
          // Clamp near the edges instead of always centering on the bar — otherwise the
          // last bar's tooltip overflows past the card's right edge (and gets clipped by
          // its rounded corner, which made the solid background look see-through).
          const translateX = left > 80 ? "-100%" : left < 20 ? "0" : "-50%";
          return (
            <div
              className="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-line px-2 py-1 text-xs shadow-pop"
              style={{
                left: `${left}%`,
                top: 0,
                transform: `translate(${translateX}, -100%)`,
                // Explicit opaque fill (not the bg-surface utility) so nothing — the gradient
                // bars behind it least of all — can ever show through the tooltip.
                backgroundColor: "var(--surface)",
              }}
            >
              <div className="font-medium text-ink">{data[hovered].label}</div>
              <div className="tabular-nums text-muted">{vnd(data[hovered].value)}</div>
            </div>
          );
        })()}
    </div>
  );
}
