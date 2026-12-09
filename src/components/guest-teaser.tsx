import Link from "next/link";
import { LogIn } from "lucide-react";
import type { Dict } from "@/lib/i18n/vi";

/** Khách chưa đăng nhập xem được các trang nội dung chính (dashboard, goals, habits,...) nhưng
 * không có dữ liệu thật để hiển thị — thay vì bị chuyển sang /login, hiện bản giới thiệu rỗng
 * này với lời mời đăng nhập. */
export function GuestTeaser({ t }: { t: Dict }) {
  return (
    <div className="grid grid-cols-1 gap-[var(--gap)]">
      <section className="card hero-glow text-center">
        <h1 className="text-2xl font-semibold sm:text-[2rem]">{t.auth.title}</h1>
        <p className="mx-auto mt-2 max-w-md text-ink-2">{t.auth.subtitle}</p>
        <Link href="/login" className="btn btn-primary mx-auto mt-5 w-fit">
          <LogIn className="size-4" aria-hidden /> {t.auth.signIn}
        </Link>
      </section>
      <section className="card grid grid-cols-1 gap-5 sm:grid-cols-3">
        {t.auth.points.map((p) => (
          <div key={p} className="rounded-2xl bg-surface-2 p-5 text-sm font-medium text-ink-2">
            {p}
          </div>
        ))}
      </section>
    </div>
  );
}
