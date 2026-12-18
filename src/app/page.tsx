import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import { ShardBackground } from "@/components/backgrounds/shard-background";
import { ProductShowcase } from "@/components/product-showcase";
import { BookGrid } from "@/components/book-grid";
import { FeaturedBook } from "@/components/featured-book";
import { db } from "@/lib/db";

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M22 12.06C22 6.51 17.52 2 12 2S2 6.51 2 12.06c0 5 3.66 9.15 8.44 9.94v-7.03H7.9v-2.91h2.54V9.84c0-2.51 1.49-3.9 3.77-3.9 1.09 0 2.23.2 2.23.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.44 2.91h-2.34V22c4.78-.79 8.44-4.94 8.44-9.94Z" />
    </svg>
  );
}

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M16.6 5.82c-.9-.95-1.4-2.2-1.4-3.52h-3.2v13.66a3.1 3.1 0 1 1-2.18-2.97V9.6a6.3 6.3 0 1 0 5.38 6.24V9.1a7.6 7.6 0 0 0 4.6 1.56V7.46a4.8 4.8 0 0 1-3.2-1.64Z" />
    </svg>
  );
}

function YoutubeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.5V8.5L15.8 12Z" />
    </svg>
  );
}

const socials = [
  {
    name: "Facebook",
    href: "https://www.facebook.com/noitaian25",
    icon: FacebookIcon,
    iconBg: "#1877F2",
  },
  {
    name: "TikTok",
    href: "https://www.tiktok.com/@noitaian",
    icon: TikTokIcon,
    iconBg: "#000000",
  },
  {
    name: "YouTube",
    href: "https://www.youtube.com/@N%E1%BB%99iT%E1%BA%A1i%E1%BA%A8n",
    icon: YoutubeIcon,
    iconBg: "#FF0000",
  },
];

export default function LandingPage() {
  return (
    <div className="relative text-white [color-scheme:dark]">
      {/* Nền AeroShards tràn toàn trang — cố định sau lưng mọi section khi cuộn. */}
      <ShardBackground />

      {/* ===== Hero ===== */}
      <section className="relative isolate px-4 pb-20 pt-6 sm:px-6 sm:pb-28 sm:pt-8 lg:px-10">
        <nav className="relative z-10 mx-auto flex max-w-6xl items-center justify-between">
          <img src="/logo-wordmark-white.svg" alt="Nội Tại Ẩn" className="h-7 w-auto sm:h-8" />
          <Link
            href="/login"
            className="btn btn-sm rounded-full border border-white/30 bg-transparent text-white hover:bg-white/10"
          >
            Đăng nhập
          </Link>
        </nav>

        <div className="relative z-10 mx-auto mt-20 flex max-w-4xl flex-col items-center text-center sm:mt-28 lg:mt-36">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">Kỷ luật từ bên trong</p>
          <h1 className="mt-5 whitespace-nowrap text-[clamp(2.25rem,8vw,5.5rem)] font-bold uppercase leading-none tracking-tight">
            Nội Tại Ẩn
          </h1>
          <p className="mt-7 max-w-xl text-balance text-white/75">
            Nơi khơi dậy sức mạnh tiềm ẩn bên trong và chia sẻ những bài học về tư duy, kỷ luật, phát
            triển bản thân, giúp ta vượt qua giới hạn, làm chủ chính mình và không ngừng hoàn thiện mỗi
            ngày. Bởi sức mạnh lớn nhất không nằm ở những gì người khác nhìn thấy, mà nằm ở nội lực bên
            trong cần được thức tỉnh khi gặp nghịch cảnh.
          </p>
          <Link href="/dashboard" className="btn btn-primary mt-8">
            Hành trình 180 ngày <ArrowUpRight className="size-4" aria-hidden />
          </Link>
          <p className="mt-6 text-xs tracking-wide text-white/50">180 ngày · 3 kênh theo dõi · Miễn phí dùng thử</p>
        </div>
      </section>

      {/* ===== Mạng xã hội — 3 ô, thay cho lưới 4 ô "tour" trong mẫu ===== */}
      <section className="relative px-4 py-16 sm:px-6 sm:py-24 lg:px-10">
        <div className="mx-auto max-w-6xl">
          <p className="text-center text-xs font-semibold uppercase tracking-[0.3em] text-white/50">
            Theo dõi chúng tôi
          </p>
          <h2 className="mt-3 text-center text-3xl font-semibold sm:text-4xl">Kết nối cùng Nội Tại Ẩn</h2>

          <div className="mt-12 grid gap-6 sm:grid-cols-3">
            {socials.map((s) => (
              <a
                key={s.name}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col items-center gap-4 rounded-2xl border border-white/15 bg-white/[0.07] px-6 py-12 text-center backdrop-blur-xl transition-colors hover:border-white/30 hover:bg-white/[0.12]"
              >
                <span
                  className="grid size-16 place-items-center rounded-2xl text-white shadow-lg transition-transform group-hover:scale-105"
                  style={{ background: s.iconBg }}
                >
                  <s.icon className="size-8" />
                </span>
                <span className="text-lg font-semibold">{s.name}</span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Hành trình 180 ngày — giới thiệu sản phẩm, ảnh chụp thật trình bày lần lượt ===== */}
      <section className="relative px-4 py-20 sm:px-6 sm:py-28 lg:px-10">
        <div className="relative mx-auto max-w-5xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">Bên trong ứng dụng</p>
          <h2 className="mt-3 text-3xl font-semibold sm:text-4xl">Hành trình 180 ngày</h2>
          <p className="mx-auto mt-4 max-w-xl text-white/70">
            Tổng quan, tài chính, workspace và hành trình rèn kỷ luật — tất cả trong một nơi.
          </p>

          <div className="mt-14">
            <ProductShowcase />
          </div>

          <Link href="/dashboard" className="btn btn-primary mt-14">
            Bắt đầu hành trình 180 ngày <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>

      {/* ===== Sách tiêu biểu — một cuốn nổi bật, chọn trong trang quản trị ===== */}
      <Suspense fallback={null}>
        <FeaturedBookSection />
      </Suspense>

      {/* ===== Sách — các ô liên kết bán sách, quản lý trong trang quản trị ===== */}
      <section className="relative px-4 py-16 sm:px-6 sm:py-24 lg:px-10">
        <div className="mx-auto max-w-6xl">
          <p className="text-center text-xs font-semibold uppercase tracking-[0.3em] text-white/50">
            Tủ sách Nội Tại Ẩn
          </p>
          <h2 className="mt-3 text-center text-3xl font-semibold sm:text-4xl">Sách nên đọc</h2>

          <div className="mt-12">
            <Suspense fallback={<BookGridFallback />}>
              <Books />
            </Suspense>
          </div>
        </div>
      </section>
    </div>
  );
}

async function FeaturedBookSection() {
  const book = await db.book.findFirst({
    where: { visible: true, featured: true },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    select: { title: true, description: true, linkUrl: true, imageUrl: true },
  });
  if (!book) return null;
  return (
    <section className="relative px-4 py-16 sm:px-6 sm:py-20 lg:px-10">
      <FeaturedBook book={book} />
    </section>
  );
}

function BookGridFallback() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="aspect-square animate-pulse rounded-2xl border border-white/10 bg-white/[0.05]" />
      ))}
    </div>
  );
}

async function Books() {
  const books = await db.book.findMany({
    where: { visible: true },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    select: { id: true, title: true, description: true, linkUrl: true, imageUrl: true },
  });
  if (books.length === 0) return <p className="text-center text-white/50">Chưa có sách nào.</p>;
  return <BookGrid books={books} />;
}
