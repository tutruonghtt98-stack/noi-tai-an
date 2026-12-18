import type { Metadata } from "next";
import Link from "next/link";
import { getOptionalUser } from "@/lib/session";
import { getI18n } from "@/lib/i18n";
import { CATEGORIES, getFeed } from "@/lib/community";
import { Composer } from "@/components/community/composer";
import { FeedList } from "@/components/community/feed-list";
import { CommunitySidebar } from "@/components/community/sidebar";
import type { PostCategory } from "@/generated/prisma/client";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata: Metadata = { title: "Cộng đồng" };

export default async function CommunityFeed({ searchParams }: { searchParams: Promise<{ cat?: string; f?: string }> }) {
  const user = await getOptionalUser();
  const { t } = await getI18n();
  const sp = await searchParams;
  const category = CATEGORIES.includes(sp.cat as PostCategory) ? (sp.cat as PostCategory) : null;
  // "Đang theo dõi" cần một viewer thật — khách chưa đăng nhập chỉ xem được feed công khai "Tất cả".
  const following = !!user && sp.f === "following";
  const qs = (o: { cat?: string | null; f?: boolean }) => {
    const p = new URLSearchParams();
    if (o.cat) p.set("cat", o.cat);
    if (o.f) p.set("f", "following");
    const s = p.toString();
    return s ? `/community?${s}` : "/community";
  };
  // Khách chưa đăng nhập vẫn xem được feed công khai thật (không giả lập) — chỉ ẩn khung đăng bài
  // và tab "Đang theo dõi" vì cả hai đều cần một tài khoản.
  const feed = await getFeed(user?.id ?? null, { category, followingOf: following && user ? user.id : null });

  return (
    <div className="grid grid-cols-1 gap-[var(--gap)] lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="grid min-w-0 grid-cols-1 content-start gap-[var(--gap)]">
        {user && <Composer allowImage={false} />}
        {user && (
          <nav className="segmented w-fit" aria-label={t.follow.feedFollowing}>
            <Link href={qs({ cat: category })} aria-current={!following ? "page" : undefined}>
              {t.follow.feedAll}
            </Link>
            <Link href={qs({ cat: category, f: true })} aria-current={following ? "page" : undefined}>
              {t.follow.feedFollowing}
            </Link>
          </nav>
        )}
        <nav className="no-scrollbar flex gap-1.5 overflow-x-auto" aria-label="Category">
          {[null, ...CATEGORIES].map((c) => (
            <Link
              key={c ?? "all"}
              href={qs({ cat: c, f: following })}
              aria-current={category === c ? "page" : undefined}
              className="min-h-9 shrink-0 rounded-full bg-surface px-4 py-2 text-sm font-medium text-ink-2 shadow-card aria-[current=page]:bg-ink aria-[current=page]:text-bg"
            >
              {c ? t.community.categories[c] : t.community.all}
            </Link>
          ))}
        </nav>
        <FeedList
          key={`${category ?? "all"}-${following}`}
          initial={feed.items}
          nextCursor={feed.nextCursor}
          filter={{ category, following }}
          isAdmin={user?.role === "ADMIN"}
          emptyText={following ? t.follow.followingEmpty : undefined}
        />
      </div>

      <CommunitySidebar />
    </div>
  );
}
