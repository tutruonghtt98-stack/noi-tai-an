/**
 * Thông tin pháp lý hiển thị trên các trang chính sách & footer.
 * Điền qua biến môi trường để không phải sửa code. Cổng thanh toán (PayOS/SePay)
 * thường yêu cầu các thông tin này hiển thị công khai trước khi duyệt merchant.
 */
export const business = {
  brand: "Nội Tại Ẩn",
  legalName: process.env.BUSINESS_LEGAL_NAME || "Nội Tại Ẩn",
  email: process.env.SUPPORT_EMAIL || "noitaian26@gmail.com",
  phone: process.env.SUPPORT_PHONE || "0964009053",
  // Liên kết chat Zalo trực tiếp từ số điện thoại hỗ trợ ở trên.
  zaloUrl: `https://zalo.me/${(process.env.SUPPORT_PHONE || "0964009053").replace(/\D/g, "")}`,
  domain: (process.env.AUTH_URL || "https://ten-mien.vn").replace(/^https?:\/\//, "").replace(/\/$/, ""),
  updated: "19/10/2026",
};
