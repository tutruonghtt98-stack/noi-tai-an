"use client";

import { useState } from "react";
import { BarChart3, LoaderCircle } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { ColumnChart, type Point } from "@/components/charts";
import { getBookClickStats } from "@/actions/books";

export function BookClickStatsButton({ id, title }: { id: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [points, setPoints] = useState<Point[] | null>(null);
  const [total, setTotal] = useState(0);

  const show = async () => {
    setOpen(true);
    setLoading(true);
    const res = await getBookClickStats(id);
    if (res.ok) {
      setPoints(
        res.data.days.map((d) => ({
          key: d.date,
          label: d.date.slice(5).replace("-", "/"),
          value: d.count,
        })),
      );
      setTotal(res.data.total);
    }
    setLoading(false);
  };

  return (
    <>
      <button type="button" className="icon-btn" aria-label="Thống kê click" onClick={show}>
        <BarChart3 className="size-4" aria-hidden />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Lượt click · ${title}`}>
        {loading && (
          <div className="flex items-center justify-center py-10">
            <LoaderCircle className="size-5 animate-spin text-muted" aria-hidden />
          </div>
        )}
        {!loading && points && (
          <div>
            <p className="mb-5 text-sm text-muted">
              Tổng cộng <span className="font-semibold text-ink">{total}</span> lượt bấm (toàn thời gian) · 30 ngày gần nhất bên dưới
            </p>
            <ColumnChart points={points} height={180} />
          </div>
        )}
      </Modal>
    </>
  );
}
