"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { ArrowUpRight, BookOpen, ChevronLeft, ChevronRight } from "lucide-react";
import { recordBookClick } from "@/actions/books";

type Book = {
  id: string;
  title: string;
  description: string | null;
  linkUrl: string;
  imageUrl: string | null;
};

const PAGE_SIZE = 8;

export function BookGrid({ books }: { books: Book[] }) {
  const [page, setPage] = useState(0);
  const pageCount = Math.ceil(books.length / PAGE_SIZE);
  const shown = books.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  return (
    <div>
      <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {shown.map((b) => (
          <a
            key={b.id}
            href={b.linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => void recordBookClick(b.id)}
            className="group flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-white/[0.07] text-left backdrop-blur-xl transition-colors hover:border-white/30 hover:bg-white/[0.12]"
          >
            <div className="aspect-square w-full overflow-hidden bg-white/5">
              {b.imageUrl ? (
                <img
                  src={b.imageUrl}
                  alt={b.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="grid h-full w-full place-items-center text-white/30">
                  <BookOpen className="size-10" aria-hidden />
                </div>
              )}
            </div>
            <div className="flex flex-1 flex-col gap-1.5 p-4">
              <p className="line-clamp-2 font-semibold">{b.title}</p>
              {b.description && <p className="line-clamp-2 text-sm text-white/60">{b.description}</p>}
              <span className="mt-auto inline-flex items-center gap-1 pt-2 text-xs font-semibold uppercase tracking-wide text-accent">
                Xem sách <ArrowUpRight className="size-3.5" aria-hidden />
              </span>
            </div>
          </a>
        ))}
      </div>

      {pageCount > 1 && (
        <div className="mt-8 flex items-center justify-center gap-4">
          <button
            type="button"
            className="icon-btn border border-white/20 bg-white/5 text-white disabled:opacity-30"
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            aria-label="Trang trước"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <span className="text-sm text-white/60">
            Trang {page + 1} / {pageCount}
          </span>
          <button
            type="button"
            className="icon-btn border border-white/20 bg-white/5 text-white disabled:opacity-30"
            disabled={page >= pageCount - 1}
            onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
            aria-label="Trang sau"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
