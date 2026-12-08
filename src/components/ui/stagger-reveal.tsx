"use client";
import { Effects, type EffectsProps } from "@animate-ui/react/primitives/effects/effect";

/** Bọc client cho primitive Effects — cho phép dùng hiệu ứng xuất hiện (mờ dần/nhòe-rõ/trượt vào, so le
 * từng phần tử) trong các trang server component bằng cách truyền JSX đã dựng sẵn làm children.
 * blur mặc định tắt: Framer Motion để lại filter: blur(0px) trên phần tử mãi mãi sau khi hiệu ứng
 * chạy xong (không tự xoá), và trên Safari/WebKit (gồm cả Chrome trên iOS — cùng dùng engine này)
 * có một filter khác none trên tổ tiên làm hỏng việc bắt chạm/click của phần tử con định vị absolute
 * tràn ra ngoài khung tổ tiên đó (ví dụ danh sách sổ xuống của CategoryCombobox) — bấm vào phần tràn
 * ra ngoài trông như không phản hồi dù nhìn thấy rõ ràng. */
export function StaggerReveal({ children, holdDelay = 60, fade = true, blur = false, slide = true, asChild = true, ...props }: EffectsProps) {
  return (
    <Effects asChild={asChild} fade={fade} blur={blur} slide={slide} holdDelay={holdDelay} {...props}>
      {children}
    </Effects>
  );
}
