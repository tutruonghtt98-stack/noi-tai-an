"use server";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { run, UserError } from "@/lib/action";
import { markOrderPaid } from "@/lib/payments/orders";
import { updateProPrices } from "@/lib/pricing";
import { updateSupportUrl, SUPPORT_URL_CACHE_TAG } from "@/lib/app-settings";

/** Cấp/đổi gói thủ công (tặng, xử lý khiếu nại, đối soát). months = 0 → về FREE. */
export async function adminSetPlan(userId: string, plan: "FREE" | "PRO" | "TEAM", months: number) {
  return run(async () => {
    await requireAdmin();
    const p = z.enum(["FREE", "PRO", "TEAM"]).parse(plan);
    const m = z.number().int().min(0).max(60).parse(months);
    const expires = new Date();
    expires.setMonth(expires.getMonth() + m);
    await db.user.update({
      where: { id: userId },
      data: p === "FREE" || m === 0 ? { plan: "FREE", planExpiresAt: null, teamSeats: null } : { plan: p, planExpiresAt: expires },
    });
    revalidatePath("/admin", "layout");
  });
}

export async function adminSetBanned(userId: string, banned: boolean) {
  return run(async () => {
    const admin = await requireAdmin();
    if (admin.id === userId) throw new UserError("SELF");
    await db.user.update({ where: { id: userId }, data: { bannedAt: banned ? new Date() : null } });
    revalidatePath("/admin", "layout");
  });
}

export async function adminSetRole(userId: string, role: "USER" | "ADMIN") {
  return run(async () => {
    const admin = await requireAdmin();
    if (admin.id === userId) throw new UserError("SELF");
    await db.user.update({ where: { id: userId }, data: { role: z.enum(["USER", "ADMIN"]).parse(role) } });
    revalidatePath("/admin", "layout");
  });
}

/** Đối soát thủ công: khách chuyển khoản sai nội dung nhưng đã nhận tiền. */
export async function adminMarkPaid(orderId: string, note: string) {
  return run(async () => {
    const admin = await requireAdmin();
    const ref = `MANUAL-${admin.email ?? admin.id}-${z.string().trim().max(80).parse(note) || Date.now()}`;
    const res = await markOrderPaid(orderId, ref);
    if (!res.ok) throw new UserError(res.reason ?? "ERROR");
    revalidatePath("/admin", "layout");
  });
}

/** Đổi giá gói Pro hiển thị trên /pricing và dùng khi tạo đơn mới. */
export async function adminUpdatePricing(monthly: number, yearly: number) {
  return run(async () => {
    await requireAdmin();
    const schema = z.object({ monthly: z.number().int().min(1_000).max(50_000_000), yearly: z.number().int().min(1_000).max(500_000_000) });
    const d = schema.parse({ monthly, yearly });
    await updateProPrices(d.monthly, d.yearly);
    revalidatePath("/pricing");
    revalidatePath("/admin/pricing");
  });
}

/** Đổi link "Hỗ trợ" ở sidebar (vd: trang Facebook hỗ trợ khách hàng). */
export async function adminUpdateSupportUrl(url: string) {
  return run(async () => {
    await requireAdmin();
    const schema = z.string().trim().url().max(500);
    const d = schema.parse(url);
    await updateSupportUrl(d);
    updateTag(SUPPORT_URL_CACHE_TAG);
    revalidatePath("/", "layout");
    revalidatePath("/admin/settings");
  });
}

export async function adminCancelOrder(orderId: string) {
  return run(async () => {
    await requireAdmin();
    await db.order.updateMany({ where: { id: orderId, status: { in: ["PENDING", "EXPIRED"] } }, data: { status: "CANCELLED" } });
    revalidatePath("/admin", "layout");
  });
}

// ---------- Kiểm duyệt cộng đồng ----------

/** action: hide = ẩn nội dung & đóng báo cáo; dismiss = bỏ qua; restore = hiện lại. */
export async function adminResolveReport(reportId: string, action: "hide" | "dismiss") {
  return run(async () => {
    const admin = await requireAdmin();
    const r = await db.report.findUnique({ where: { id: reportId } });
    if (!r) throw new UserError("NOT_FOUND");
    if (action === "hide") {
      if (r.postId) await db.post.updateMany({ where: { id: r.postId }, data: { hiddenAt: new Date() } });
      if (r.commentId) await db.comment.updateMany({ where: { id: r.commentId }, data: { hiddenAt: new Date() } });
      // Đóng mọi báo cáo khác về cùng nội dung
      await db.report.updateMany({
        where: { status: "OPEN", OR: [r.postId ? { postId: r.postId } : {}, r.commentId ? { commentId: r.commentId } : {}].filter((x) => Object.keys(x).length) },
        data: { status: "RESOLVED", resolvedBy: admin.id, resolvedAt: new Date() },
      });
    } else {
      await db.report.update({ where: { id: reportId }, data: { status: "DISMISSED", resolvedBy: admin.id, resolvedAt: new Date() } });
    }
    revalidatePath("/admin", "layout");
    revalidatePath("/community", "layout");
  });
}

export async function adminRestorePost(postId: string) {
  return run(async () => {
    await requireAdmin();
    await db.post.update({ where: { id: postId }, data: { hiddenAt: null } });
    revalidatePath("/admin", "layout");
    revalidatePath("/community", "layout");
  });
}
