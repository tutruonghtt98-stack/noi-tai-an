import "server-only";
import type { CurrentUser } from "@/lib/session";
import type { getDashboard, HabitView, GoalView, GoalOption, HabitOption } from "@/lib/queries";
import type { getJourneyDashboard } from "@/lib/journey-queries";
import type { getAccessibleBoards, getWorkCompletionReport } from "@/lib/work-queries";
import type { getTodayVariableExpenses, FinanceDashboard, SerializedFinanceTransaction } from "@/lib/finance-queries";
import { todayISO, toDbDate, addDays, type ISODate } from "@/lib/dates";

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

export function demoHabit(id: string, name: string, icon: string, current: number, scheduledToday: boolean, doneToday: boolean): HabitView {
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

export function demoGoal(id: string, title: string, color: string, progress: number, horizon: GoalView["horizon"]): GoalView {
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

/** Danh sách mục tiêu (dạng option) để các nút "Tạo mới" có sẵn lựa chọn gắn mục tiêu. */
export function demoGoalOptions(): GoalOption[] {
  return [
    { id: "dg-1", title: "Đọc 12 cuốn sách trong năm", horizon: "YEAR", year: new Date().getFullYear(), quarter: null, month: null, weekStart: null },
    { id: "dg-2", title: "Chạy 5km không nghỉ", horizon: "QUARTER", year: new Date().getFullYear(), quarter: 1, month: null, weekStart: null },
    { id: "dg-3", title: "Tiết kiệm 20 triệu", horizon: "MONTH", year: new Date().getFullYear(), quarter: null, month: 1, weekStart: null },
  ] as unknown as GoalOption[];
}

/** Danh sách thói quen (dạng option) cho ô chọn "Thói quen hỗ trợ" trong form mục tiêu. */
export function demoHabitOptions(): HabitOption[] {
  return demoHabits().map((h) => ({ id: h.id, name: h.name, color: h.color, goalId: null, goal: null })) as unknown as HabitOption[];
}

/** Bộ dữ liệu cho /goals — một mục tiêu mỗi cấp kỳ hạn để phần nhóm theo kỳ có nội dung. */
export function demoGoals(year: number): GoalView[] {
  const week = todayISO();
  return [
    demoGoal("dg-1", "Đọc 12 cuốn sách trong năm", "ochre", 0.42, "YEAR"),
    { ...demoGoal("dg-2", "Chạy 5km không nghỉ", "jade", 0.68, "QUARTER"), quarter: Math.ceil((new Date().getMonth() + 1) / 3), year },
    { ...demoGoal("dg-3", "Tiết kiệm 20 triệu", "mist", 0.25, "MONTH"), month: new Date().getMonth() + 1, year },
    { ...demoGoal("dg-4", "Hoàn thành báo cáo tuần", "rose", 0.8, "WEEK"), weekStart: week, year },
  ] as unknown as GoalView[];
}

/** Bộ dữ liệu cho /journey — một hành trình đang chạy ở Level 01, ngày 5/180. */
export function demoJourneyPage() {
  const today = todayISO();
  const habits = demoHabits();
  const journey = {
    journey: {
      id: "dj-1",
      status: "ACTIVE",
      currentDay: 5,
      programId: "dp-1",
      program: { durationDays: 180 },
      timezone: "Asia/Ho_Chi_Minh",
      commitments: { wakeTime: "06:30" },
    },
    today,
    dayRecord: {
      status: "IN_PROGRESS",
      wakeConfirmedAt: null,
      reflection: null,
      dailyChallengeCompletedAt: null,
    },
    level: {
      number: 1,
      title: "RESET",
      endDay: 15,
      objective: "Nhìn rõ hiện trạng, sắp xếp lại nhịp sống và thiết lập những thói quen nền tảng vừa sức.",
      reflectionQuestions: ["Điều gì khiến bạn hài lòng nhất tuần này?", "Bạn muốn điều chỉnh gì cho tuần tới?"],
    },
    levelReview: null,
    dailyScore: 58,
    workspaceTasks: [
      { id: "dwt-1", title: "Gửi báo cáo tuần", description: null, priority: "NORMAL", dueDate: null, completedAt: null, listName: "Đang làm", boardName: "Công việc" },
      { id: "dwt-2", title: "Chuẩn bị họp khách hàng", description: null, priority: "URGENT", dueDate: null, completedAt: null, listName: "Đang làm", boardName: "Công việc" },
    ],
    personalMissions: [
      { id: "dpm-1", title: "Đọc 20 trang sách", description: null, category: "growth", suggestedMinutes: 20, xpReward: 10, completedAt: null },
    ],
    dailyChallenge: { title: "Không dùng điện thoại 30 phút trước khi ngủ", description: "Thử thách nhỏ giúp ngủ ngon hơn.", completionCriteria: "Xác nhận đã thực hiện", xpReward: 15, completed: false },
    habits,
    achievements: [{ id: "da-1", definition: { title: "Khởi đầu vững vàng", description: "Hoàn thành 5 ngày đầu tiên của hành trình." } }],
    weeklyCommitmentProgress: [
      { optionId: "wc-1", label: "Tập thể dục", count: 3, target: 5, done: false, checkedToday: true },
      { optionId: "wc-2", label: "Đọc sách", count: 5, target: 5, done: true, checkedToday: true },
    ],
  };
  const expense = { totalVnd: 120_000, entries: [{ id: "de-1", amountVnd: 120_000, note: "Ăn trưa", category: "food" }] };
  return {
    journey: journey as unknown as Awaited<ReturnType<typeof getJourneyDashboard>>,
    expense: expense as unknown as Awaited<ReturnType<typeof getTodayVariableExpenses>>,
  };
}

/** Bộ dữ liệu cho /workspace — một bảng mẫu với vài thẻ trải trên 3 cột. */
export function demoBoards(): Awaited<ReturnType<typeof getAccessibleBoards>> {
  const card = (id: string, listId: string, title: string, priority: string) => ({
    id,
    listId,
    label: null,
    title,
    description: null,
    teamId: null,
    reviewerEmail: null,
    assignees: [],
    dueDate: null,
    startDate: null,
    completedAt: null,
    priority,
    sortOrder: 0,
    checklist: [],
  });
  return [
    {
      id: "db-1",
      name: "Công việc của tôi",
      userId: "demo",
      access: "owner",
      dueDate: null,
      lists: [
        { id: "dl-1", name: "listToDo", color: "muted", cards: [card("dc-1", "dl-1", "Lên kế hoạch tuần mới", "NORMAL"), card("dc-2", "dl-1", "Phản hồi email khách hàng", "URGENT")] },
        { id: "dl-2", name: "listInProgress", color: "mist", cards: [card("dc-3", "dl-2", "Chuẩn bị slide thuyết trình", "NORMAL")] },
        { id: "dl-3", name: "listDone", color: "jade", cards: [card("dc-4", "dl-3", "Nộp báo cáo tháng", "LOW")] },
      ],
    },
  ] as unknown as Awaited<ReturnType<typeof getAccessibleBoards>>;
}

/** Bộ dữ liệu cho /finance. */
export function demoFinance(): { dashboard: FinanceDashboard; transactionsWindow: SerializedFinanceTransaction[]; savingsGoals: { id: string; name: string; targetVnd: number; targetDate: ISODate | null; savedVnd: number }[] } {
  const now = new Date().toISOString();
  const tx = (id: string, type: "INCOME" | "EXPENSE", amountVnd: number, category: string, daysAgo: number): SerializedFinanceTransaction => ({
    id,
    type,
    amountVnd,
    category,
    accountName: "Tiền mặt",
    note: null,
    occurredAt: toDbDate(addDays(todayISO(), -daysAgo)).toISOString(),
    recurringRuleId: null,
    savingsGoalId: null,
    createdAt: now,
    updatedAt: now,
  });
  const transactionsWindow = [
    tx("dt-1", "INCOME", 15_000_000, "Lương", 3),
    tx("dt-2", "EXPENSE", 2_500_000, "Ăn uống", 2),
    tx("dt-3", "EXPENSE", 800_000, "Di chuyển", 1),
    tx("dt-4", "EXPENSE", 1_200_000, "Mua sắm", 0),
  ];
  const dashboard: FinanceDashboard = {
    incomeThisMonth: 15_000_000,
    expenseThisMonth: 4_500_000,
    budgets: [
      { category: "Ăn uống", limitVnd: 3_000_000, spentVnd: 2_500_000, level: "WARN_80" },
      { category: "Di chuyển", limitVnd: 1_000_000, spentVnd: 800_000, level: "WARN_80" },
    ],
    recentTransactions: transactionsWindow,
    recurringRules: [],
  };
  const savingsGoals = [{ id: "dsg-1", name: "Quỹ dự phòng", targetVnd: 50_000_000, targetDate: null, savedVnd: 18_000_000 }];
  return { dashboard, transactionsWindow, savingsGoals };
}

/** Bộ dữ liệu cho /departments. */
export function demoDepartments() {
  const active = { id: "dw-1", name: "Không gian làm việc", ownerId: "demo", _count: { departments: 2, members: 5 } };
  return {
    active,
    list: [active],
    overview: {
      departments: 2,
      members: 5,
      teams: 3,
      recentDepartments: [
        { id: "dd-1", name: "Kinh doanh", color: "ochre", _count: { members: 3, teams: 2 }, manager: { name: "Lê Thị Hoa", image: null } },
        { id: "dd-2", name: "Vận hành", color: "jade", _count: { members: 2, teams: 1 }, manager: null },
      ],
    },
  };
}

/** Bộ dữ liệu cho /analytics. */
export function demoWorkReport(): Awaited<ReturnType<typeof getWorkCompletionReport>> {
  const today = todayISO();
  const dailyCompletions = Array.from({ length: 30 }, (_, i) => {
    const d = addDays(today, -(29 - i));
    return { key: d, label: d.slice(5), value: Math.round(Math.random() * 3) };
  });
  return {
    total: 24,
    buckets: { early: 10, onTime: 9, late: 5, noDeadline: 0 },
    onTimeRate: 0.79,
    openCount: 6,
    rows: [
      { id: "dr-1", title: "Nộp báo cáo tháng", dueDate: toDbDate(today), completedAt: new Date(), bucket: "onTime" },
      { id: "dr-2", title: "Chuẩn bị slide thuyết trình", dueDate: toDbDate(addDays(today, -1)), completedAt: new Date(), bucket: "early" },
      { id: "dr-3", title: "Phản hồi email khách hàng", dueDate: toDbDate(addDays(today, -2)), completedAt: new Date(), bucket: "late" },
    ],
    dailyCompletions,
    byTaskRate: [
      { id: "db-1", label: "Nộp báo cáo tháng", value: 0.9, note: "9/10" },
      { id: "db-2", label: "Chuẩn bị slide thuyết trình", value: 0.7, note: "7/10" },
    ],
  } as unknown as Awaited<ReturnType<typeof getWorkCompletionReport>>;
}

/** Bộ dữ liệu cho /habits. */
export function demoHabits(): HabitView[] {
  return [
    demoHabit("dh-1", "Đọc sách 20 phút", "book", 12, true, false),
    demoHabit("dh-2", "Chạy bộ / vận động", "walk", 9, true, true),
    demoHabit("dh-3", "Thiền 10 phút", "brain", 21, true, false),
    demoHabit("dh-4", "Uống đủ nước", "water", 6, true, true),
    demoHabit("dh-5", "Viết nhật ký", "pen", 4, false, false),
    demoHabit("dh-6", "Ngủ trước 23h", "moon", 15, true, false),
  ];
}
