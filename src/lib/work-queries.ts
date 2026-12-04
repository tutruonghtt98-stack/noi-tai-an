import "server-only";
import { db } from "@/lib/db";
import { getUserTeamIds } from "@/lib/department-queries";
import { DEFAULT_LISTS, type CardAssignee } from "./work-types";

export type WorkFilter = "all" | "vip" | "wholesale" | "new" | "subscribers";
export type WorkSort = "spend" | "orders" | "recent";

const TAG_FOR_FILTER: Partial<Record<WorkFilter, string>> = {
  vip: "VIP",
  wholesale: "Bán sỉ",
  subscribers: "Đăng ký nhận tin",
};

function startOfMonth(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export async function getWorkCustomers(userId: string, opts: { search?: string; filter?: WorkFilter; sort?: WorkSort } = {}) {
  const { search, filter = "all", sort = "spend" } = opts;
  const q = search?.trim();
  const tag = TAG_FOR_FILTER[filter];

  return db.workCustomer.findMany({
    where: {
      userId,
      ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { city: { contains: q, mode: "insensitive" } }] } : {}),
      ...(filter === "new" ? { createdAt: { gte: startOfMonth() } } : {}),
      ...(tag ? { tags: { has: tag } } : {}),
    },
    orderBy: sort === "orders" ? { orders: "desc" } : sort === "recent" ? { lastOrderAt: "desc" } : { lifetimeCents: "desc" },
  });
}

export async function getWorkStats(userId: string) {
  const all = await db.workCustomer.findMany({ where: { userId }, select: { channel: true, orders: true, lifetimeCents: true, createdAt: true, tags: true } });
  const total = all.length;
  const online = all.filter((c) => c.channel === "ONLINE").length;
  const inStore = total - online;
  const newThisMonth = all.filter((c) => c.createdAt >= startOfMonth()).length;
  const repeat = all.filter((c) => c.orders > 1).length;
  const repeatRate = total ? repeat / total : 0;
  const totalLifetimeCents = all.reduce((sum, c) => sum + c.lifetimeCents, 0);
  const avgLifetimeCents = total ? Math.round(totalLifetimeCents / total) : 0;
  const tagCount = (tag: string) => all.filter((c) => c.tags.includes(tag)).length;
  return {
    total,
    online,
    inStore,
    newThisMonth,
    repeatRate,
    totalLifetimeCents,
    avgLifetimeCents,
    vip: tagCount("VIP"),
    wholesale: tagCount("Bán sỉ"),
    subscribers: tagCount("Đăng ký nhận tin"),
  };
}

// ---------- Workspace (Kanban) ----------

export { DEFAULT_LISTS } from "./work-types";

export type BoardAccess = "owner" | "member";

/** Bảng không còn là khái niệm hiển thị cho người dùng (view đã gộp hết thẻ của mọi bảng lại) — nhưng
 * mỗi thẻ vẫn cần thuộc một WorkList/WorkBoard nào đó, nên user chưa sở hữu bảng nào thì được tự động
 * cấp 1 bảng ẩn danh ngay khi mở Workspace, để "+ Thêm việc" luôn tạo được thẻ. */
async function ensureDefaultBoard(userId: string) {
  const owned = await db.workBoard.count({ where: { userId } });
  if (owned > 0) return;
  await db.workBoard.create({
    data: {
      userId,
      name: "Công việc của tôi",
      sortOrder: 0,
      lists: { create: DEFAULT_LISTS.map((l, i) => ({ name: l.name, color: l.color, sortOrder: i })) },
    },
  });
}

/** Không có cron nền, nên "quét" ngay trước khi đọc dữ liệu: thẻ đã quá hạn (dueDate đã qua) mà chưa ở
 * cột "Hoàn thành" (và chưa ở sẵn "Quá hạn") thì tự động chuyển sang cột "Quá hạn" của đúng bảng đó.
 * Bỏ qua thẻ đang ở "Xem lại": thẻ đó đã được người phụ trách chủ động gửi lên chờ chủ bảng duyệt,
 * nên không được kéo ngược lại Quá hạn chỉ vì hạn chót đã qua — nếu không, người được cấp quyền (không
 * phải chủ bảng/người duyệt) sẽ không bao giờ đưa được thẻ ra khỏi Quá hạn. */
async function sweepOverdueCards() {
  const overdueLists = await db.workList.findMany({ where: { name: "listOverdue" }, select: { id: true, boardId: true } });
  if (!overdueLists.length) return;
  const keepLists = await db.workList.findMany({
    where: { name: { in: ["listDone", "listReview"] }, boardId: { in: overdueLists.map((l) => l.boardId) } },
    select: { id: true, boardId: true },
  });
  const keepByBoard = new Map<string, string[]>();
  for (const l of keepLists) keepByBoard.set(l.boardId, [...(keepByBoard.get(l.boardId) ?? []), l.id]);
  const now = new Date();
  await Promise.all(
    overdueLists.map((ol) => {
      const keepIds = keepByBoard.get(ol.boardId) ?? [];
      return db.workCard.updateMany({
        where: {
          list: { boardId: ol.boardId },
          dueDate: { lt: now },
          listId: { notIn: [ol.id, ...keepIds] },
        },
        data: { listId: ol.id },
      });
    }),
  );
}

/** Bảng mà user sở hữu, được gắn làm người phụ trách bảng, thuộc team phụ trách bảng, hoặc có ít nhất
 * một thẻ được cấp quyền riêng (có trong card.assignees — bảng nối WorkCardAssignee — hoặc card.teamId) — để thẻ được giao luôn hiện ra ngay
 * dưới đúng tên bảng của người tạo, không cần một mục "Được giao cho tôi" riêng.
 * Chủ bảng xem/thao tác toàn quyền; người phụ trách và thành viên team phụ trách chỉ xem/thao tác được
 * đúng những thẻ mà chủ bảng đã cấp quyền trực tiếp (có tên trong card.assignees, tức bảng nối WorkCardAssignee) hoặc cấp cho team của họ (card.teamId). */
export async function getAccessibleBoards(userId: string) {
  await ensureDefaultBoard(userId);
  await sweepOverdueCards();
  const teamIds = await getUserTeamIds(userId);
  const cardGrant = { OR: [{ assignees: { some: { userId } } }, ...(teamIds.length ? [{ teamId: { in: teamIds } }] : [])] };
  const boards = await db.workBoard.findMany({
    where: {
      OR: [{ userId }, { assigneeUserId: userId }, ...(teamIds.length ? [{ teamId: { in: teamIds } }] : []), { lists: { some: { cards: { some: cardGrant } } } }],
    },
    orderBy: { sortOrder: "asc" },
    include: {
      user: { select: { id: true, name: true, image: true } },
      lists: {
        orderBy: { sortOrder: "asc" },
        include: {
          cards: {
            orderBy: { sortOrder: "asc" },
            include: { assignees: { select: { email: true, userId: true, user: { select: { name: true } } } } },
          },
        },
      },
    },
  });
  const toCardAssignees = (assignees: { email: string; userId: string | null; user: { name: string | null } | null }[]): CardAssignee[] =>
    assignees.map((a) => ({ email: a.email, userId: a.userId, name: a.user?.name ?? null }));
  return boards.map((b) => {
    const access: BoardAccess = b.userId === userId ? "owner" : "member";
    if (access === "owner") {
      return {
        ...b,
        access,
        lists: b.lists.map((l) => ({ ...l, cards: l.cards.map((c) => ({ ...c, assignees: toCardAssignees(c.assignees) })) })),
      };
    }
    return {
      ...b,
      access,
      lists: b.lists.map((l) => ({
        ...l,
        cards: l.cards
          .filter((c) => c.assignees.some((a) => a.userId === userId) || (c.teamId && teamIds.includes(c.teamId)))
          .map((c) => ({ ...c, assignees: toCardAssignees(c.assignees) })),
      })),
    };
  });
}

export type WorkBoardWithLists = Awaited<ReturnType<typeof getAccessibleBoards>>[number];

// ---------- Báo cáo hoàn thành công việc ----------

export type CompletionBucket = "early" | "onTime" | "late" | "noDeadline";

function completionBucket(dueDate: Date | null, completedAt: Date): CompletionBucket {
  if (!dueDate) return "noDeadline";
  const due = dueDate.toISOString().slice(0, 10);
  const done = completedAt.toISOString().slice(0, 10);
  if (done < due) return "early";
  if (done === due) return "onTime";
  return "late";
}

const DAY_MS = 86_400_000;

export async function getWorkCompletionReport(userId: string, opts: { days?: number } = {}) {
  const { days = 30 } = opts;
  const since = new Date(Date.now() - days * DAY_MS);

  const [cards, openCount] = await Promise.all([
    db.workCard.findMany({
      where: { completedAt: { gte: since }, list: { board: { userId } } },
      select: { id: true, title: true, dueDate: true, completedAt: true, list: { select: { board: { select: { id: true, name: true } } } } },
      orderBy: { completedAt: "desc" },
    }),
    db.workCard.count({ where: { completedAt: null, list: { board: { userId } } } }),
  ]);

  const buckets: Record<CompletionBucket, number> = { early: 0, onTime: 0, late: 0, noDeadline: 0 };
  // Bảng không còn là khái niệm hiển thị cho người dùng — tỉ lệ đúng hạn chia theo TỪNG VIỆC
  // (tên thẻ) thay vì theo bảng.
  const byTask: { id: string; name: string; scheduled: number; onTime: number; completedAt: Date }[] = [];
  const rows = cards.map((c) => {
    const bucket = completionBucket(c.dueDate, c.completedAt!);
    buckets[bucket]++;
    if (bucket !== "noDeadline") {
      byTask.push({ id: c.id, name: c.title, scheduled: 1, onTime: bucket === "late" ? 0 : 1, completedAt: c.completedAt! });
    }
    return { id: c.id, title: c.title, dueDate: c.dueDate, completedAt: c.completedAt!, bucket };
  });

  const scheduled = buckets.early + buckets.onTime + buckets.late;
  const onTimeRate = scheduled ? (buckets.early + buckets.onTime) / scheduled : 0;

  const dayBuckets = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) dayBuckets.set(new Date(Date.now() - i * DAY_MS).toISOString().slice(0, 10), 0);
  for (const c of cards) {
    const key = c.completedAt!.toISOString().slice(0, 10);
    if (dayBuckets.has(key)) dayBuckets.set(key, dayBuckets.get(key)! + 1);
  }
  const dailyCompletions = [...dayBuckets.entries()].map(([key, value]) => ({
    key,
    label: new Date(key).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" }),
    value,
  }));

  const byTaskRate = byTask
    .sort((a, b) => b.onTime - a.onTime || b.completedAt.getTime() - a.completedAt.getTime())
    .slice(0, 10)
    .map((task) => ({ id: task.id, label: task.name, value: task.onTime / task.scheduled, note: `${task.onTime}/${task.scheduled}` }));

  return { total: cards.length, buckets, onTimeRate, openCount, rows: rows.slice(0, 30), dailyCompletions, byTaskRate };
}

// ---------- Bình luận thẻ ----------

export async function getCardComments(cardId: string) {
  return db.workCardComment.findMany({
    where: { cardId },
    orderBy: { createdAt: "asc" },
    include: { user: { select: { name: true, image: true } } },
  });
}
