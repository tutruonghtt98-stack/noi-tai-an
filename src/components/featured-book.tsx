"use client";
/* eslint-disable @next/next/no-img-element */
import { ArrowUpRight, BookOpen } from "lucide-react";
import { recordBookClick } from "@/actions/books";

type Book = {
  id: string;
  title: string;
  description: string | null;
  linkUrl: string;
  imageUrl: string | null;
};

export function FeaturedBook({ book, reverse = false }: { book: Book; reverse?: boolean }) {
  return (
    <div
      className={`mx-auto flex max-w-6xl flex-col items-center gap-10 rounded-3xl border border-white/15 bg-white/[0.06] p-6 backdrop-blur-xl sm:p-10 md:items-stretch md:gap-14 ${reverse ? "md:flex-row-reverse" : "md:flex-row"}`}
    >
      <div className="aspect-square w-full self-start overflow-hidden rounded-2xl bg-white/5 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.8)] sm:w-72 md:w-64 md:shrink-0 lg:w-80">
        {book.imageUrl ? (
          <img src={book.imageUrl} alt={book.title} className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full w-full place-items-center text-white/30">
            <BookOpen className="size-12" aria-hidden />
          </div>
        )}
      </div>
      <div className="flex w-full flex-col items-start justify-center text-left">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">Sách tiêu biểu</p>
        <h3 className="mt-3 text-2xl font-semibold sm:text-3xl">{book.title}</h3>
        {book.description && <p className="mt-4 w-full text-justify text-white/70">{book.description}</p>}
        <a
          href={book.linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void recordBookClick(book.id)}
          className="btn btn-primary mt-7"
        >
          Mua ngay <ArrowUpRight className="size-4" aria-hidden />
        </a>
      </div>
    </div>
  );
}
