import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { BookFormButton } from "./book-form";
import { DeleteBookButton } from "./delete-button";
import { BookClickStatsButton } from "./click-stats";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata: Metadata = { title: "Quản trị · Sách" };

export default async function AdminBooks() {
  await requireAdmin();
  const books = await db.book.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }] });

  return (
    <section className="card min-w-0">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-muted">
          Các ô liên kết bán sách hiển thị ở landing page, dưới mục &quot;Hành trình 180 ngày&quot;. Chỉ sách đang bật
          &quot;Hiển thị&quot; mới lên trang. Số thứ tự nhỏ hơn hiện trước.
        </p>
        <BookFormButton />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="text-left text-ink-2">
            <tr className="border-b border-line">
              <th className="py-3 pr-4 font-medium">Sách</th>
              <th className="py-3 pr-4 font-medium">Liên kết</th>
              <th className="py-3 pr-4 text-right font-medium">Thứ tự</th>
              <th className="py-3 pr-4 text-right font-medium">Hiển thị</th>
              <th className="py-3 text-right font-medium" />
            </tr>
          </thead>
          <tbody>
            {books.map((b) => (
              <tr key={b.id} className="border-b border-line last:border-0">
                <td className="max-w-[260px] py-3 pr-4">
                  <div className="flex items-center gap-3">
                    {b.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={b.imageUrl} alt="" className="h-14 w-10 shrink-0 rounded-md object-cover" />
                    ) : (
                      <span className="h-14 w-10 shrink-0 rounded-md bg-surface-2" />
                    )}
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate font-medium" title={b.title}>
                        <span className="truncate">{b.title}</span>
                        {b.featured && <span className="badge shrink-0 bg-ochre-soft text-ochre-ink">Tiêu biểu</span>}
                      </p>
                      {b.description && <p className="line-clamp-1 text-xs text-muted">{b.description}</p>}
                    </div>
                  </div>
                </td>
                <td className="max-w-[160px] truncate py-3 pr-4 text-muted">{b.linkUrl}</td>
                <td className="tabular py-3 pr-4 text-right">{b.order}</td>
                <td className="py-3 pr-4 text-right">
                  <span className={b.visible ? "badge bg-jade-soft text-jade-ink" : "badge"}>{b.visible ? "Đang hiện" : "Đã ẩn"}</span>
                </td>
                <td className="py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <BookClickStatsButton id={b.id} title={b.title} />
                    <BookFormButton book={b} />
                    <DeleteBookButton id={b.id} title={b.title} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {books.length === 0 && <p className="py-8 text-center text-sm text-muted">Chưa có sách nào.</p>}
      </div>
    </section>
  );
}
