import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getOptionalUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Bảng giá",
};

export const instant = false;

// Paywall đã tắt — mọi tài khoản đều dùng miễn phí, không còn gói nào để bán.
export default async function PricingPage() {
  const user = await getOptionalUser();
  redirect(user ? "/dashboard" : "/login");
}
