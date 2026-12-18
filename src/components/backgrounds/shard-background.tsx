"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

// Chỉ tải trên trình duyệt: hiệu ứng dùng WebGPU, không render được phía server.
const AeroShards = dynamic(() => import("@/components/backgrounds/aero-shards"), { ssr: false });

/**
 * Nền động (đăng nhập, landing...). Máy không hỗ trợ WebGPU vẫn thấy nền tối + quầng sáng tĩnh.
 * `position="fixed"` (mặc định) phủ toàn khung nhìn — dùng cho trang chỉ có một màn hình (đăng nhập).
 * `position="absolute"` chỉ phủ khung cha gần nhất có `position: relative` — dùng khi nền chỉ nằm
 * trong một section (vd. phần hero của landing page) chứ không tràn xuống các section bên dưới.
 */
export function ShardBackground({ position = "fixed" }: { position?: "fixed" | "absolute" }) {
  const [reduced, setReduced] = useState(false);
  const [failed, setFailed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    // Trên điện thoại, hiệu ứng chạy để tĩnh (không bay lượn) để đỡ tốn pin/GPU.
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  return (
    <div aria-hidden className={`pointer-events-none ${position} inset-0 -z-10 overflow-hidden bg-[#0c0b0a]`}>
      {/* Trên điện thoại: chỉ để nền đen, không hiển thị hiệu ứng mảnh ghép hay quầng sáng. */}
      {!isMobile && (
        <>
          <div className="absolute -right-40 -top-40 size-[36rem] rounded-full bg-[#c08a1f] opacity-20 blur-3xl" />
          <div className="absolute -bottom-48 -left-24 size-[28rem] rounded-full bg-[#22996a] opacity-10 blur-3xl" />
          {!failed && (
            <AeroShards
              shardColor="#B8945A"
              accentColor="#E0A93A"
              backgroundColor="transparent"
              paused={reduced}
              intro={!reduced}
              onError={() => setFailed(true)}
            />
          )}
        </>
      )}
      {/* Lớp tối nhẹ để chữ trắng luôn đủ tương phản */}
      <div className="pointer-events-none absolute inset-0 bg-black/35" />
    </div>
  );
}
