import "server-only";
import { db } from "@/lib/db";

/** Dùng khi admin chưa lưu lần nào (lần đầu chạy, trước khi có dòng AppSetting). */
export const SUPPORT_URL_DEFAULT = "https://www.facebook.com/noitaian25/";

/** Link "Hỗ trợ" ở sidebar — admin chỉnh ở /admin/settings, lưu trong bảng AppSetting. */
export async function getSupportUrl(): Promise<string> {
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
