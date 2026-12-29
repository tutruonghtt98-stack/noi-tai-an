import { redirect } from "next/navigation";

export const instant = false;

// Paywall đã tắt — mọi tài khoản đều dùng miễn phí, không còn gì để quản lý.
export default function BillingPage() {
  redirect("/dashboard");
}
