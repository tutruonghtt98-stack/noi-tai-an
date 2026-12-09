import "server-only";
import type { CurrentUser } from "@/lib/session";
import type { getDashboard, HabitView, GoalView } from "@/lib/queries";
import type { getJourneyDashboard } from "@/lib/journey-queries";
import type { getAccessibleBoards } from "@/lib/work-queries";
import { todayISO, toDbDate, type ISODate } from "@/lib/dates";

/**
 * Dữ liệu minh hoạ cho khách chưa đăng nhập — để các trang nội dung chính hiện ĐÚNG giao diện
 * thật (không phải một trang giới thiệu rời rạc), nhưng không chạm DB. Mọi thao tác ghi (tick
 * thói quen, tạo mục tiêu,...) vẫn đi qua các server action thật, nên khách bấm vào sẽ tự
 * nhiên được requireUser() đưa sang /login — không cần tự tay chặn từng nút.
 */

/** Người dùng mẫu — đủ field của User để các trang dùng `user.timezone`, `user.focusMinutes`,... */
export function demoUser(): CurrentUser {
  const now = new Date();
  return {
    id: "demo",
    name: "Khách",
    email: null,
    emailVerified: null,
    image: null,
    role: "USER",
    plan: "FREE",
    planExpiresAt: null,
    trialEndsAt: null,
    locale: "vi",
    theme: "SYSTEM",
    accent: "ochre",
    density: "comfortable",
    timezone: "Asia/Ho_Chi_Minh",
    weekStartsOn: 1,
    focusMinutes: 25,
    breakMinutes: 5,
    dailyFocusGoal: 120,
    onboardedAt: now,
    journeyOfferStatus: null,
    bannedAt: null,
    teamSeats: null,
    username: null,
    bio: null,
    profilePublic: false,
    showGoals: true,
    showStats: true,
    showBadges: true,
    showChallenges: true,
    leaderboardOptIn: true,
    autoShareAchievements: true,
    createdAt: now,
    updatedAt: now,
  } as unknown as CurrentUser;
}

function demoHabit(id: string, name: string, icon: string, current: number, scheduledToday: boolean, doneToday: boolean): HabitView {
  return {
    id,
    name,
    description: null,
    color: "ochre",
    icon,
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    targetPerDay: 1,
    goalId: null,
    goal: null,
    createdAt: todayISO(),
    logs: {},
    todayCount: doneToday ? 1 : 0,
    stats: { current, best: current, rate: 0.86, doneToday, scheduledToday },
  } as unknown as HabitView;
}

function demoGoal(id: string, title: string, color: string, progress: number, horizon: GoalView["horizon"]): GoalView {
  return {
    id,
    title,
    why: null,
    horizon,
    year: new Date().getFullYear(),
    quarter: null,
    month: null,
    weekStart: null,
    status: "ACTIVE",
    color,
    targetValue: 100,
    currentValue: Math.round(progress * 100),
    unit: "%",
    dueDate: null,
    completedAt: null,
    parent: null,
    counts: { tasks: 8, done: Math.round(progress * 8), children: 0, projects: 0 },
    progress,
  } as unknown as GoalView;
}

/** Bộ dữ liệu cho /dashboard. */
export function demoDashboard(today: ISODate, weekDays: ISODate[]) {
  const habits = [
    demoHabit("dh-1", "Đọc sách 20 phút", "book", 12, true, false),
    demoHabit("dh-2", "Chạy bộ / vận động", "walk", 12, true, false),
    demoHabit("dh-3", "Thiền 10 phút", "brain", 12, true, false),
    demoHabit("dh-4", "Uống đủ nước", "water", 6, true, true),
  ];
  const priorities = [
    { id: "dp-1", title: "Hoàn thành báo cáo tuần", done: false },
    { id: "dp-2", title: "Gọi điện hỏi thăm gia đình", done: false },
    { id: "dp-3", title: "Dọn dẹp bàn làm việc", done: true },
  ];
  const activeGoals = [
    demoGoal("dg-1", "Đọc 12 cuốn sách trong năm", "ochre", 0.42, "YEAR"),
    demoGoal("dg-2", "Chạy 5km không nghỉ", "jade", 0.68, "QUARTER"),
    demoGoal("dg-3", "Tiết kiệm 20 triệu", "mist", 0.25, "MONTH"),
  ];
  const days: Record<ISODate, number | null> = {};
  const [y, m] = today.split("-").map(Number) as [number, number];
  for (let i = 1; i <= 8; i++) {
    const iso = `${y}-${String(m).padStart(2, "0")}-${String(i).padStart(2, "0")}`;
    days[iso] = i % 3 === 0 ? 92 : 55;
  }

  const d = {
    day: { tasks: priorities.map((p) => ({ id: p.id, title: p.title, done: p.done })), focusCount: 2, focusMinutes: 65 },
    habits,
    goals: activeGoals,
    score: 58,
    priorities,
    dueHabits: habits,
    activeGoals,
    avgProgress: 0.45,
    bestStreak: 12,
    calendar: { year: y, month: m, days },
    completedThisMonth: 2,
  };

  // Khớp hình dạng hàng DB thật (date là Date, không phải chuỗi ISO) vì trang dashboard tự
  // map weekTasks qua fromDbDate() như khi lấy từ db.task.findMany(...).
  const weekTasks = [
    { id: "wt-1", title: "Họp nhóm 9h", date: toDbDate(weekDays[1] ?? today), startTime: "09:00", estimateMin: 60, status: "TODO", goal: null },
    { id: "wt-2", title: "Viết blog cá nhân", date: toDbDate(weekDays[2] ?? today), startTime: "14:00", estimateMin: 90, status: "TODO", goal: null },
    { id: "wt-3", title: "Tập gym", date: toDbDate(today), startTime: "18:00", estimateMin: 60, status: "DONE", goal: { color: "jade" } },
  ] as unknown as { id: string; title: string; date: Date; startTime: string | null; estimateMin: number | null; status: string; goal: { color: string } | null }[];

  const journey = {
    level: { number: 1, title: "RESET", objective: "Nhìn rõ hiện trạng, sắp xếp lại nhịp sống và thiết lập những thói quen nền tảng vừa sức." },
    journey: { currentDay: 5 },
  } as unknown as Awaited<ReturnType<typeof getJourneyDashboard>>;

  return {
    d: d as unknown as Awaited<ReturnType<typeof getDashboard>>,
    weekTasks,
    boards: [] as Awaited<ReturnType<typeof getAccessibleBoards>>,
    journey,
  };
}
