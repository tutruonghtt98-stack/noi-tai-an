/** Quyền duyệt thẻ Workspace (chuyển vào/ra khỏi cột Hoàn thành) — dùng chung giữa server actions
 * (actions/work.ts) và các trang chuẩn bị dữ liệu cho client (Dashboard, Workspace). Tách riêng vì
 * actions/work.ts có "use server" — mọi export ở đó phải là hàm async, không import được hàm thuần
 * từ file đó vào nơi khác. */

/** Chủ bảng — toàn quyền (tạo/xoá thẻ, cấp quyền, duyệt Hoàn thành). */
export function isBoardOwner(board: { userId: string }, userId: string) {
  return board.userId === userId;
}

/** Người duyệt được gán riêng cho thẻ (card.reviewerEmail, tách biệt với người phụ trách) — so khớp
 * không phân biệt hoa/thường vì email nhập tay, giống AssigneePicker. */
export function isCardReviewer(card: { reviewerEmail: string | null }, userEmail: string | null | undefined) {
  return !!card.reviewerEmail && !!userEmail && card.reviewerEmail.toLowerCase() === userEmail.toLowerCase();
}

/** Chủ bảng VÀ người duyệt đều được duyệt thẻ vào/ra cột Hoàn thành. */
export function canApproveCard(card: { reviewerEmail: string | null }, board: { userId: string }, userId: string, userEmail: string | null | undefined) {
  return isBoardOwner(board, userId) || isCardReviewer(card, userEmail);
}
