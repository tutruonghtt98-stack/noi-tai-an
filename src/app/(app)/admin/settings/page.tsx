import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";
import { getSupportUrl } from "@/lib/app-settings";
import { SupportUrlForm } from "./form";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata: Metadata = { title: "Cài đặt chung" };

export default async function AdminSettingsPage() {
  await requireAdmin();
  const supportUrl = await getSupportUrl();

  return (
    <section className="card max-w-lg">
      <h2 className="card-title mb-1">Link Hỗ trợ</h2>
      <p className="mb-6 text-sm text-ink-2">Đường dẫn khi người dùng bấm mục "Hỗ trợ" ở sidebar — ví dụ trang Facebook hoặc Zalo hỗ trợ khách hàng.</p>
      <SupportUrlForm initial={supportUrl} />
    </section>
  );
}
