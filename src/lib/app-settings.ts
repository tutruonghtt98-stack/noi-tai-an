import "server-only";
import { cacheTag } from "next/cache";
import { db } from "@/lib/db";

/** Dùng khi admin chưa lưu lần nào (lần đầu chạy, trước khi có dòng AppSetting). */
export const SUPPORT_URL_DEFAULT = "https://www.facebook.com/noitaian25/";

export const SUPPORT_URL_CACHE_TAG = "support-url";

/** Link "Hỗ trợ" ở sidebar + footer công khai — admin chỉnh ở /admin/settings, lưu trong bảng
 * AppSetting. Cache lại (và chỉ tự xoá cache khi admin lưu link mới, xem adminUpdateSupportUrl):
 * footer công khai được Next.js prerender tĩnh lúc build, một lệnh đọc DB "sống" không cache ở đây
 * sẽ làm build mọi trang công khai (/, /pricing, /contact...) lỗi ngay lúc build. */
export async function getSupportUrl(): Promise<string> {
  "use cache";
  cacheTag(SUPPORT_URL_CACHE_TAG);
  const row = await db.appSetting.findUnique({ where: { id: 1 } });
  return row?.supportUrl || SUPPORT_URL_DEFAULT;
}

export async function updateSupportUrl(url: string) {
  await db.appSetting.upsert({
    where: { id: 1 },
    create: { id: 1, supportUrl: url },
    update: { supportUrl: url },
  });
}
