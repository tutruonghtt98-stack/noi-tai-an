import { getI18n } from "@/lib/i18n";
import { getOptionalUser } from "@/lib/session";
import { PageHeader } from "@/components/page-header";
import { CommunityTabs } from "./tabs";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export default async function CommunityLayout({ children }: { children: React.ReactNode }) {
  // Chỉ trang /community (feed) cho khách xem được (trang con tự chặn qua requireUser riêng) —
  // layout này không được chặn ở đây, nếu không cả cây /community/* sẽ bị đá sang /login trước
  // khi trang con kịp tự quyết định có hiện bản dành cho khách hay không.
  const user = await getOptionalUser();
  const { t } = await getI18n();
  return (
    <>
      <PageHeader title={t.community.title} subtitle={t.community.subtitle} />
      <CommunityTabs profileHref={user?.username ? `/u/${user.username}` : "/login"} />
      {children}
    </>
  );
}
