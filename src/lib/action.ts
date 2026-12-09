import "server-only";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { PlanLimitError } from "@/lib/plan";

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

export class UserError extends Error {}

/**
 * requireUser()/requireAdmin() gọi redirect("/login"...) khi chưa đăng nhập — đúng cho trang
 * (chặn truy cập), nhưng trong một server action (vd. khách bấm vào thói quen demo trên trang
 * công khai) điều đó khiến trình duyệt ĐIỀU HƯỚNG hẳn sang /login mà người dùng không hề bấm nút
 * đăng nhập. Nhận diện đúng redirect này qua `digest` ("NEXT_REDIRECT;<type>;<url>;...") để chặn
 * lại và trả về lỗi có cấu trúc thay — mọi redirect/notFound() khác (vd. trong chính action) vẫn
 * đi qua unstable_rethrow() như cũ.
 */
function isLoginRedirect(e: unknown): boolean {
  const digest = (e as { digest?: unknown } | null)?.digest;
  if (typeof digest !== "string") return false;
  const [kind, , url] = digest.split(";");
  return kind === "NEXT_REDIRECT" && typeof url === "string" && url.startsWith("/login");
}

/**
 * Bọc server action: trả về lỗi có cấu trúc thay vì ném lỗi ra client.
 * Mã lỗi: VALIDATION · PLAN_LIMIT:<limit> · NOT_FOUND · UNAUTHENTICATED · <mã UserError> · ERROR
 */
export async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (isLoginRedirect(e)) return { ok: false, error: "UNAUTHENTICATED" };
    unstable_rethrow(e); // để redirect()/notFound() khác hoạt động bình thường
    if (e instanceof PlanLimitError) return { ok: false, error: e.message };
    if (e instanceof ZodError) return { ok: false, error: "VALIDATION" };
    if (e instanceof UserError) return { ok: false, error: e.message };
    console.error("[action]", e);
    return { ok: false, error: "ERROR" };
  }
}
