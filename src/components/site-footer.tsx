import Link from "next/link";
import { dictionaries } from "@/lib/i18n";
import { business } from "@/lib/business";
import { getSupportUrl } from "@/lib/app-settings";

async function currentYear() {
  "use cache";
  return new Date().getFullYear();
}

/** Icon Facebook đơn giản — lucide-react cố tình không có logo thương hiệu nên vẽ tay. */
function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M13.5 21v-7.5h2.5l.5-3h-3V8.5c0-.9.25-1.5 1.5-1.5H16.5V4.3C16.2 4.26 15.2 4.17 14 4.17c-2.4 0-4 1.46-4 4.15V10.5H7.5v3H10V21h3.5Z" />
    </svg>
  );
}

// Luôn hiển thị nhãn tiếng Việt — footer được dùng trong khung layout tĩnh
// (public), nơi không đọc cookie/session để có thể prerender tĩnh thật.
export async function SiteFooter() {
  const [year, supportUrl] = await Promise.all([currentYear(), getSupportUrl()]);
  const t = dictionaries.vi.legal;
  const links = [
    ["/pricing", t.pricing],
    ["/terms", t.terms],
    ["/privacy", t.privacy],
    ["/refund", t.refund],
    ["/contact", t.contact],
  ] as const;
  return (
    <footer className="mt-10 border-t border-line py-8 text-sm text-muted">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1">
          <p className="font-medium text-ink-2">
            © {year} {business.brand}
          </p>
          <p className="flex flex-wrap items-center gap-x-2">
            <span>{business.email}</span>
            <a
              href={supportUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#1877F2] underline-offset-4 hover:underline"
              aria-label="Facebook"
            >
              <FacebookIcon className="size-3.5" /> Facebook
            </a>
          </p>
        </div>
        <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Legal">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="underline-offset-4 hover:text-ink hover:underline">
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
