"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Brain, Flame, Layers, Lightbulb, Share2, Sparkles, Sprout, Sunrise, Target, TrendingUp } from "lucide-react";

// Hiệu ứng cuộn kiểu Apple: mỗi khối chữ mờ dần + trồi lên khi lọt vào khung nhìn.
function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add("is-visible");
          observer.unobserve(el);
        }
      },
      { threshold: 0.2, rootMargin: "0px 0px -10% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return ref;
}

function PanelIcon({ icon: Icon }: { icon: typeof Sparkles }) {
  return (
    <span className="mx-auto mb-6 grid size-14 place-items-center rounded-2xl border border-white/15 bg-white/[0.06] text-accent">
      <Icon className="size-7" aria-hidden />
    </span>
  );
}

function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} className={`story-reveal mx-auto max-w-3xl text-center ${className}`}>
      {children}
    </div>
  );
}

const VALUES = [
  {
    icon: Brain,
    title: "Tư duy",
    desc: "Mở rộng góc nhìn, học cách suy nghĩ sâu sắc và đưa ra những lựa chọn đúng đắn.",
  },
  {
    icon: Target,
    title: "Kỷ luật",
    desc: "Xây dựng thói quen tốt, kiên trì với mục tiêu và hành động ngay cả khi không có động lực.",
  },
  {
    icon: Flame,
    title: "Nội lực",
    desc: "Rèn luyện ý chí, làm chủ cảm xúc và vững vàng trước những biến động của cuộc sống.",
  },
  {
    icon: Sprout,
    title: "Trưởng thành",
    desc: "Học hỏi từ trải nghiệm, nhìn nhận những sai lầm và không ngừng hoàn thiện chính mình.",
  },
];

export function BrandStory() {
  return (
    <section className="relative px-4 py-28 sm:px-6 sm:py-40 lg:px-10">
      <div className="mx-auto flex max-w-3xl flex-col gap-28 sm:gap-40">
        {/* 1 */}
        <Panel>
          <PanelIcon icon={Sparkles} />
          <h2 className="text-balance text-3xl font-bold leading-tight sm:text-5xl">
            Sức mạnh đến từ bên trong
          </h2>
          <p className="mt-8 text-balance text-lg leading-relaxed text-white/70 sm:text-xl">
            Có những sức mạnh không thể nhìn thấy bằng mắt. Có những giá trị không được đo đếm bằng tiền
            bạc, địa vị hay sự công nhận của người khác. Và có những cuộc chiến lớn nhất trong cuộc đời
            không diễn ra ở thế giới bên ngoài, mà diễn ra ngay bên trong mỗi con người.
          </p>
          <p className="mt-6 text-balance leading-relaxed text-white/60">
            Chúng ta thường dành rất nhiều thời gian để tìm kiếm thành công, chờ đợi động lực, mong muốn
            được công nhận và cố gắng trở thành hình mẫu mà xã hội kỳ vọng. Nhưng đôi khi, điều chúng ta
            thực sự cần không phải là chạy nhanh hơn người khác, mà là hiểu rõ chính mình, chiến thắng
            những giới hạn bên trong và tìm lại sức mạnh vốn có.
          </p>
          <p className="mt-8 text-xl font-semibold text-white sm:text-2xl">
            Đó cũng chính là lý do Sốp đặt tên Nội Tại Ẩn.
          </p>
        </Panel>

        {/* 2 */}
        <Panel>
          <PanelIcon icon={Lightbulb} />
          <h2 className="text-balance text-3xl font-bold leading-tight sm:text-5xl">
            Đánh thức sức mạnh chưa được khai phá
          </h2>
          <p className="mt-8 text-balance leading-relaxed text-white/70 sm:text-lg">
            Được xây dựng từ một niềm tin đơn giản: Mỗi con người đều sở hữu một nguồn sức mạnh tiềm ẩn.
            Đó là ý chí khi đối diện nghịch cảnh, là sự kiên trì khi không ai nhìn thấy, là kỷ luật khi
            không còn động lực và là khả năng đứng dậy sau những lần vấp ngã.
          </p>
          <p className="mt-6 text-balance leading-relaxed text-white/60">
            Nhưng sức mạnh ấy không tự nhiên xuất hiện. Nó được hình thành qua quá trình học hỏi, rèn
            luyện, suy ngẫm và không ngừng hoàn thiện bản thân.
          </p>
          <p className="mt-6 text-balance leading-relaxed text-white/60">
            Chúng tôi tin rằng một người thực sự mạnh mẽ không phải là người chưa từng thất bại, mà là
            người đủ bản lĩnh để đối diện với chính mình, chấp nhận những thiếu sót và kiên trì thay đổi
            từng ngày.
          </p>
        </Panel>

        {/* 3 */}
        <Panel>
          <PanelIcon icon={Share2} />
          <h2 className="text-balance text-3xl font-bold leading-tight sm:text-5xl">
            Lan tỏa những giá trị vượt thời gian
          </h2>
          <p className="mt-8 text-balance leading-relaxed text-white/70 sm:text-lg">
            Thông qua những câu chuyện truyền cảm hứng, triết lý sống, bài học nhân sinh và kiến thức
            phát triển bản thân, Nội Tại Ẩn mong muốn trở thành một nguồn tham khảo tích cực trên hành
            trình trưởng thành của mỗi người.
          </p>
        </Panel>

        {/* 4 — giá trị cốt lõi */}
        <Panel className="max-w-5xl">
          <PanelIcon icon={Layers} />
          <h2 className="text-balance text-3xl font-bold leading-tight sm:text-5xl">
            Những giá trị cốt lõi
          </h2>
          <div className="mt-14 grid gap-6 text-left sm:grid-cols-2">
            {VALUES.map((v) => (
              <div
                key={v.title}
                className="rounded-2xl border border-white/15 bg-white/[0.06] p-7 backdrop-blur-xl"
              >
                <v.icon className="size-7 text-accent" aria-hidden />
                <h3 className="mt-4 text-xl font-semibold">{v.title}</h3>
                <p className="mt-2 leading-relaxed text-white/65">{v.desc}</p>
              </div>
            ))}
          </div>
        </Panel>

        {/* 5 */}
        <Panel>
          <PanelIcon icon={TrendingUp} />
          <h2 className="text-balance text-3xl font-bold leading-tight sm:text-5xl">
            Hành trình trở thành phiên bản tốt hơn
          </h2>
          <p className="mt-8 text-balance leading-relaxed text-white/70 sm:text-lg">
            Sốp không tin vào những thay đổi chỉ diễn ra trong một đêm, nó chỉ được hình thành từ những
            bước tiến nhỏ được duy trì mỗi ngày.
          </p>
          <p className="mt-6 text-balance leading-relaxed text-white/60">
            Bởi một cuốn sách có thể thay đổi cách bạn suy nghĩ. Một bài học có thể khiến bạn nhìn nhận
            cuộc sống theo một góc độ khác. Nhưng chỉ có hành động và sự kiên trì mới thực sự tạo nên một
            con người mới.
          </p>
          <p className="mt-6 text-balance leading-relaxed text-white/60">
            Sốp không mong muốn trở thành nơi chỉ mang đến cho bạn những cảm xúc tích cực nhất thời. Điều
            hướng đến là khơi gợi suy ngẫm, thúc đẩy hành động và giúp mỗi người tìm thấy động lực để tự
            thay đổi cuộc đời mình.
          </p>
        </Panel>

        {/* 6 — kết, tagline */}
        <Panel>
          <PanelIcon icon={Sunrise} />
          <h2 className="text-balance text-3xl font-bold leading-tight sm:text-5xl">
            Nội tại đủ mạnh, cuộc đời sẽ đổi thay
          </h2>
          <p className="mt-8 text-balance leading-relaxed text-white/70 sm:text-lg">
            Có thể ta chưa phải là người giỏi nhất. Có thể ta vẫn đang loay hoay trên hành trình tìm
            kiếm phương hướng. Nhưng điều đó không có nghĩa ta không thể trở nên tốt hơn.
          </p>
          <p className="mt-6 text-balance leading-relaxed text-white/60">
            Đừng chờ đợi một thời điểm hoàn hảo. Đừng phụ thuộc vào sự công nhận của người khác. Và đừng
            đánh giá thấp sức mạnh của những nỗ lực thầm lặng.
          </p>
          <p className="mt-6 text-balance leading-relaxed text-white/60">
            Hãy bắt đầu từ bên trong, rèn luyện bản thân mỗi ngày và để những thay đổi nhỏ tạo nên một
            con người mạnh mẽ hơn.
          </p>
        </Panel>
      </div>
    </section>
  );
}
