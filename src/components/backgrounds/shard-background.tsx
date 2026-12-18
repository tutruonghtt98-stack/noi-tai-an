"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

// Chỉ tải trên trình duyệt: hiệu ứng dùng WebGPU, không render được phía server.
const AeroShards = dynamic(() => import("@/components/backgrounds/aero-shards"), { ssr: false });

// Vị trí các dấu cộng tĩnh hiển thị trên mobile thay cho hiệu ứng mảnh ghép WebGPU.
const MOBILE_MARKERS = [
  { x: 8, y: 14, size: 12, delay: 0 },
  { x: 62, y: 10, size: 10, delay: 1.2 },
  { x: 28, y: 42, size: 8, delay: 2.1 },
  { x: 85, y: 55, size: 10, delay: 0.6 },
  { x: 15, y: 70, size: 9, delay: 1.8 },
  { x: 70, y: 82, size: 11, delay: 2.7 },
];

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
      {/* Trên điện thoại: chỉ để nền đen, giữ lại các dấu cộng tĩnh (nhẹ, không cần WebGPU). */}
      {isMobile && (
        <div className="absolute inset-0">
          {MOBILE_MARKERS.map((m, i) => (
            <span
              key={i}
              className="absolute text-white/25"
              style={{ left: `${m.x}%`, top: `${m.y}%`, fontSize: m.size, animation: `shard-marker-pulse 4.5s ease-in-out ${m.delay}s infinite` }}
            >
              +
            </span>
          ))}
        </div>
      )}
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
