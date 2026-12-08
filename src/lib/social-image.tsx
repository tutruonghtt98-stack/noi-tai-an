export const SOCIAL_IMAGE_ALT = "Nội Tại Ẩn — Kỷ luật từ bên trong";
export const SOCIAL_IMAGE_SIZE = { width: 1200, height: 630 };

export function SocialImageContent() {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "80px 96px",
        background: "#121212",
        color: "#f3f0e9",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div
          style={{
            display: "flex",
            width: 56,
            height: 56,
            borderRadius: 16,
            background: "#f2c14e",
            color: "#121212",
            fontSize: 30,
            fontWeight: 700,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          N
        </div>
        <div style={{ display: "flex", fontSize: 28, fontWeight: 600, letterSpacing: -0.5 }}>Nội Tại Ẩn</div>
      </div>
      <div style={{ display: "flex", marginTop: 56, fontSize: 64, fontWeight: 700, letterSpacing: -1.5, lineHeight: 1.15 }}>
        Kỷ luật từ bên trong
      </div>
      <div style={{ display: "flex", marginTop: 28, fontSize: 30, color: "#b9b4a8", maxWidth: 920, lineHeight: 1.4 }}>
        Mục tiêu năm–quý–tháng, theo dõi thói quen, Top 5 ưu tiên mỗi ngày và phiên tập trung sâu.
      </div>
    </div>
  );
}
