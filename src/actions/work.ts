"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { run, UserError } from "@/lib/action";
import { DEFAULT_LISTS, getCardComments } from "@/lib/work-queries";
import { getUserTeamIds, getUserTeams, getUserWorkspaceMembers } from "@/lib/department-queries";
import { zonedDateTimeToUTC } from "@/lib/dates";
import { getI18n } from "@/lib/i18n";
import type { Prisma } from "@/generated/prisma/client";
import type { ChecklistItem } from "@/lib/work-types";
import { recordWorkCardScoreEvent, syncOverdueDiscipline } from "@/lib/journey-score-ledger";
import { syncJourneyAchievements } from "@/lib/journey-achievements";
import { isBoardOwner, canApproveCard } from "@/lib/work-permissions";

const customerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(160),
  city: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((v) => v || null),
  channel: z.enum(["ONLINE", "IN_STORE"]),
  tags: z.array(z.string().trim().min(1).max(30)).max(10).default([]),
});
export type CustomerInput = z.input<typeof customerSchema>;

export async function createWorkCustomer(input: CustomerInput) {
  return run(async () => {
    const user = await requireUser();
    const data = customerSchema.parse(input);
    await db.workCustomer.create({ data: { ...data, userId: user.id } });
    revalidatePath("/customers");
  });
}

export async function updateWorkCustomer(id: string, input: CustomerInput) {
  return run(async () => {
    const user = await requireUser();
    const row = await db.workCustomer.findUnique({ where: { id }, select: { userId: true } });
    if (!row || row.userId !== user.id) throw new UserError("VALIDATION");
    const data = customerSchema.parse(input);
    await db.workCustomer.update({ where: { id }, data });
    revalidatePath("/customers");
  });
}

export async function deleteWorkCustomer(id: string) {
  return run(async () => {
    const user = await requireUser();
    const row = await db.workCustomer.findUnique({ where: { id }, select: { userId: true } });
    if (!row || row.userId !== user.id) throw new UserError("VALIDATION");
    await db.workCustomer.delete({ where: { id } });
    revalidatePath("/customers");
  });
}

// ---------- Workspace (Kanban) ----------

const boardSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((v) => v || null),
  dueDate: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || null),
  assignee: z
    .string()
    .trim()
    .toLowerCase()
    .email()
    .max(160)
    .optional()
    .or(z.literal(""))
    .transform((v) => v || null),
  teamId: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || null),
});
export type BoardInput = z.input<typeof boardSchema>;

/** Team phải thuộc workspace mà user sở hữu/tham gia — tránh gắn team của người khác vào bảng/thẻ của mình. */
async function resolveTeam(userId: string, teamId: string | null) {
  if (!teamId) return null;
  const team = await db.team.findFirst({ where: { id: teamId, department: { workspace: { OR: [{ ownerId: userId }, { members: { some: { userId } } }] } } }, select: { id: true } });
  if (!team) throw new UserError("VALIDATION");
  return teamId;
}

async function notifyTeamShared(teamId: string, actor: { id: string; name: string | null; email: string | null }, title: string, body: string) {
  const members = await db.teamMember.findMany({ where: { teamId, userId: { not: actor.id } }, select: { userId: true } });
  for (const m of members) {
    await db.notification.create({ data: { userId: m.userId, actorId: actor.id, type: "WORK_BOARD_SHARED", title, body, href: "/workspace" } });
  }
}

export async function createWorkBoard(input: BoardInput) {
  return run(async () => {
    const user = await requireUser();
    const { teamId: rawTeamId, ...data } = boardSchema.parse(input);
    const teamId = await resolveTeam(user.id, rawTeamId);
    const assigneeUserId = await resolveAssigneeId(data.assignee);
    const count = await db.workBoard.count({ where: { userId: user.id } });
    const board = await db.workBoard.create({
      data: {
        ...data,
        dueDate: data.dueDate ? zonedDateTimeToUTC(data.dueDate, user.timezone) : null,
        assigneeUserId,
        teamId,
        userId: user.id,
        sortOrder: count,
        lists: {
          create: DEFAULT_LISTS.map((l, i) => ({ name: l.name, color: l.color, sortOrder: i })),
        },
      },
    });
    if (assigneeUserId && assigneeUserId !== user.id) {
      await db.notification.create({
        data: {
          userId: assigneeUserId,
          actorId: user.id,
          type: "WORK_BOARD_SHARED",
          title: `${user.name ?? user.email ?? "Ai đó"} đã gắn bạn làm người phụ trách một bảng công việc`,
          body: data.name,
          href: "/workspace",
        },
      });
    }
    if (teamId) {
      await notifyTeamShared(teamId, user, `${user.name ?? user.email ?? "Ai đó"} đã chia sẻ bảng công việc với team của bạn`, data.name);
    }
    revalidatePath("/workspace");
    return board.id;
  });
}

export async function updateWorkBoard(id: string, input: BoardInput) {
  return run(async () => {
    const user = await requireUser();
    const row = await db.workBoard.findUnique({ where: { id }, select: { userId: true, assigneeUserId: true, teamId: true } });
    if (!row || row.userId !== user.id) throw new UserError("VALIDATION");
    const { teamId: rawTeamId, ...data } = boardSchema.parse(input);
    const teamId = await resolveTeam(user.id, rawTeamId);
    const assigneeUserId = await resolveAssigneeId(data.assignee);
    await db.workBoard.update({
      where: { id },
      data: { ...data, dueDate: data.dueDate ? zonedDateTimeToUTC(data.dueDate, user.timezone) : null, assigneeUserId, teamId },
    });
    if (assigneeUserId && assigneeUserId !== user.id && assigneeUserId !== row.assigneeUserId) {
      await db.notification.create({
        data: {
          userId: assigneeUserId,
          actorId: user.id,
          type: "WORK_BOARD_SHARED",
          title: `${user.name ?? user.email ?? "Ai đó"} đã gắn bạn làm người phụ trách một bảng công việc`,
          body: data.name,
          href: "/workspace",
        },
      });
    }
    if (teamId && teamId !== row.teamId) {
      await notifyTeamShared(teamId, user, `${user.name ?? user.email ?? "Ai đó"} đã chia sẻ bảng công việc với team của bạn`, data.name);
    }
    revalidatePath("/workspace");
  });
}

/** Đổi thứ tự hiển thị của bảng (chỉ chủ bảng) — các bảng xếp từ trên xuống theo sortOrder tăng dần. */
export async function reorderWorkBoard(id: string, sortOrder: number) {
  return run(async () => {
    const user = await requireUser();
    const row = await db.workBoard.findUnique({ where: { id }, select: { userId: true } });
    if (!row || row.userId !== user.id) throw new UserError("VALIDATION");
    const order = Math.trunc(Number.isFinite(sortOrder) ? sortOrder : 0);
    await db.workBoard.update({ where: { id }, data: { sortOrder: order } });
    revalidatePath("/workspace");
  });
}

export async function deleteWorkBoard(id: string) {
  return run(async () => {
    const user = await requireUser();
    const row = await db.workBoard.findUnique({ where: { id }, select: { userId: true } });
    if (!row || row.userId !== user.id) throw new UserError("VALIDATION");
    await db.workBoard.delete({ where: { id } });
    revalidatePath("/workspace");
  });
}

/** Tối đa số người phụ trách trên một thẻ. */
const MAX_CARD_ASSIGNEES = 10;

const cardSchema = z.object({
  listId: z.string().min(1),
  label: z
    .string()
    .trim()
    .max(30)
    .optional()
    .transform((v) => v || null),
  title: z.string().trim().min(1).max(160),
  description: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((v) => v || null),
  assignees: z
    .array(z.string().trim().toLowerCase().email().max(160))
    .max(MAX_CARD_ASSIGNEES)
    .default([])
    .transform((arr) => [...new Set(arr)]),
  dueDate: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || null),
  startDate: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || null),
  teamId: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || null),
  reviewerEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email()
    .max(160)
    .optional()
    .or(z.literal(""))
    .transform((v) => v || null),
  priority: z.enum(["LOW", "NORMAL", "URGENT"]).default("NORMAL"),
});
export type CardInput = z.input<typeof cardSchema>;

/** Báo lỗi thân thiện (thay vì VALIDATION chung) khi gửi quá số người phụ trách cho phép — đếm sau khi bỏ trùng không phân biệt hoa thường. */
function assertAssigneeLimit(input: CardInput) {
  const emails = Array.isArray(input.assignees) ? input.assignees : [];
  const distinct = new Set(emails.map((e) => (typeof e === "string" ? e.trim().toLowerCase() : e)));
  if (distinct.size > MAX_CARD_ASSIGNEES) throw new UserError("ASSIGNEE_LIMIT");
}

/** Gửi thông báo "đã gắn bạn vào một việc" cho từng người phụ trách có tài khoản, bỏ qua chính người thao tác. */
async function notifyAssignees(
  targets: { email: string; userId: string | null }[],
  actor: { id: string; name: string | null; email: string | null },
  cardTitle: string,
) {
  const userIds = new Set(targets.map((t) => t.userId).filter((id): id is string => !!id && id !== actor.id));
  for (const userId of userIds) {
    await db.notification.create({
      data: {
        userId,
        actorId: actor.id,
        type: "WORK_CARD_ASSIGNED",
        title: `${actor.name ?? actor.email ?? "Ai đó"} đã gắn bạn vào một việc`,
        body: cardTitle,
        href: "/workspace",
      },
    });
  }
}

/** Map từng email sang tài khoản trùng email (nếu có) bằng một truy vấn duy nhất; giữ nguyên thứ tự đầu vào. */
async function resolveAssigneeIds(emails: string[]): Promise<{ email: string; userId: string | null }[]> {
  if (emails.length === 0) return [];
  const users = await db.user.findMany({ where: { email: { in: emails } }, select: { id: true, email: true } });
  const byEmail = new Map(users.map((u) => [u.email, u.id]));
  return emails.map((email) => ({ email, userId: byEmail.get(email) ?? null }));
}

const assigneeUserIds = (rows: { userId: string | null }[]) => rows.map((r) => r.userId).filter((id): id is string => !!id);

async function resolveAssigneeId(email: string | null) {
  if (!email) return null;
  const target = await db.user.findUnique({ where: { email }, select: { id: true } });
  return target?.id ?? null;
}

/** Cột "Hoàn thành" (listDone) quyết định mốc completedAt cho báo cáo trước/đúng/trễ hạn. */
const isDoneList = (name: string) => name === "listDone";

/** Thẻ có nested `list.board` (shape hay dùng trong file này) — gói lại cho gọn khi gọi canApproveCard dùng chung. */
function canApproveCardNested(card: { reviewerEmail: string | null; list: { board: { userId: string } } }, userId: string, userEmail: string | null | undefined) {
  return canApproveCard(card, card.list.board, userId, userEmail);
}

/** Chủ bảng toàn quyền; người/team được cấp quyền trực tiếp trên thẻ (một trong card.assignees — bảng nối WorkCardAssignee — hoặc card.teamId)
 * chỉ xem/thao tác được đúng thẻ đó, không có quyền trên các thẻ khác của bảng. */
function canActOnCard(
  card: { assignees: { userId: string | null }[]; teamId: string | null; list: { board: { userId: string } } },
  userId: string,
  userTeamIds: string[],
) {
  return isBoardOwner(card.list.board, userId) || card.assignees.some((a) => a.userId === userId) || (!!card.teamId && userTeamIds.includes(card.teamId));
}

export async function createWorkCard(input: CardInput) {
  return run(async () => {
    const user = await requireUser();
    assertAssigneeLimit(input);
    const { teamId: rawTeamId, assignees: assigneeEmails, ...data } = cardSchema.parse(input);
    const list = await db.workList.findUnique({ where: { id: data.listId }, select: { name: true, board: { select: { userId: true } } } });
    if (!list || !isBoardOwner(list.board, user.id)) throw new UserError("VALIDATION");
    const teamId = await resolveTeam(user.id, rawTeamId);
    const count = await db.workCard.count({ where: { listId: data.listId } });
    const resolved = await resolveAssigneeIds(assigneeEmails);
    const toAssigneeIds = assigneeUserIds(resolved);
    const now = new Date();
    const dueDate = data.dueDate ? zonedDateTimeToUTC(data.dueDate, user.timezone) : null;
    const startDate = data.startDate ? zonedDateTimeToUTC(data.startDate, user.timezone) : null;
    await db.$transaction(async (tx) => {
      const card = await tx.workCard.create({
        data: {
          ...data,
          dueDate,
          startDate,
          teamId,
          sortOrder: count,
          checklist: [],
          completedAt: isDoneList(list.name) ? now : null,
          createdAt: now,
        },
      });
      if (resolved.length > 0) {
        await tx.workCardAssignee.createMany({ data: resolved.map((r) => ({ cardId: card.id, email: r.email, userId: r.userId })) });
      }
      await recordWorkCardScoreEvent(tx, {
        cardId: card.id,
        title: card.title,
        label: card.label,
        actorUserId: user.id,
        eventType: "CARD_CREATED",
        fromDueAt: null,
        toDueAt: dueDate,
        // Thẻ chưa tồn tại trước sự kiện này nên tập "trước" rỗng là đúng.
        fromAssigneeIds: [],
        toAssigneeIds,
        fromTeamId: null,
        toTeamId: card.teamId,
        fromStatus: null,
        toStatus: list.name,
        createdAt: now,
        occurredAt: now,
      });
    });
    for (const userId of toAssigneeIds) await syncOverdueDiscipline(userId, now);
    await notifyAssignees(resolved, user, data.title);
    if (teamId) await notifyTeamShared(teamId, user, `${user.name ?? user.email ?? "Ai đó"} đã cấp quyền thẻ cho team của bạn`, data.title);
    revalidatePath("/workspace");
  });
}

const cardUpdateSchema = cardSchema;
export type CardUpdateInput = z.input<typeof cardUpdateSchema>;

export async function updateWorkCard(id: string, input: CardUpdateInput) {
  return run(async () => {
    const user = await requireUser();
    assertAssigneeLimit(input);
    const { teamId: rawTeamId, assignees: assigneeEmails, ...data } = cardUpdateSchema.parse(input);
    const card = await db.workCard.findUnique({
      where: { id },
      select: {
        listId: true,
        label: true,
        title: true,
        assignees: { select: { email: true, userId: true } },
        teamId: true,
        dueDate: true,
        completedAt: true,
        createdAt: true,
        list: { select: { boardId: true, name: true, board: { select: { userId: true } } } },
      },
    });
    if (!card) throw new UserError("VALIDATION");
    const userTeamIds = await getUserTeamIds(user.id);
    if (!canActOnCard(card, user.id, userTeamIds)) throw new UserError("VALIDATION");
    const isOwner = isBoardOwner(card.list.board, user.id);
    // Thẻ đã được duyệt (ở cột Hoàn thành) — chỉ chủ bảng mới được sửa, người được cấp quyền chỉ xem.
    if (isDoneList(card.list.name) && !isOwner) throw new UserError("VALIDATION");
    const targetList = await db.workList.findUnique({ where: { id: data.listId }, select: { name: true, boardId: true } });
    if (!targetList || targetList.boardId !== card.list.boardId) throw new UserError("VALIDATION");
    const changingList = data.listId !== card.listId;
    const sortOrder = changingList ? await db.workCard.count({ where: { listId: data.listId } }) : undefined;
    // Chỉ chủ bảng mới được đổi người/team phụ trách của thẻ — người được cấp quyền chỉ cập nhật nội dung/tiến độ.
    const nextResolved = isOwner ? await resolveAssigneeIds(assigneeEmails) : card.assignees;
    // Diff theo email (email chưa khớp tài khoản không có userId để so).
    const added = nextResolved.filter((n) => !card.assignees.some((c) => c.email === n.email));
    const removed = card.assignees.filter((c) => !nextResolved.some((n) => n.email === c.email));
    const assigneeChanged = isOwner && (added.length > 0 || removed.length > 0);
    const fromAssigneeIds = assigneeUserIds(card.assignees);
    const toAssigneeIds = assigneeUserIds(nextResolved);
    const teamId = isOwner ? await resolveTeam(user.id, rawTeamId) : card.teamId;
    const teamChanged = isOwner && teamId !== card.teamId;
    const dueDate = data.dueDate ? zonedDateTimeToUTC(data.dueDate, user.timezone) : null;
    const startDate = data.startDate ? zonedDateTimeToUTC(data.startDate, user.timezone) : null;
    const dueDateChanged = (card.dueDate?.getTime() ?? null) !== (dueDate?.getTime() ?? null);
    const completedAt = changingList ? (isDoneList(targetList.name) ? (card.completedAt ?? new Date()) : null) : undefined;
    const statusChanged = changingList;
    const completedNow = !isDoneList(card.list.name) && isDoneList(targetList.name) && !card.completedAt;
    const eventType = completedNow
      ? "CARD_COMPLETED"
      : isDoneList(card.list.name) && !isDoneList(targetList.name)
        ? "CARD_REOPENED"
        : assigneeChanged
          ? "ASSIGNEE_CHANGED"
          : dueDateChanged
            ? "DUE_DATE_CHANGED"
            : teamChanged
              ? "TEAM_CHANGED"
              : "CARD_UPDATED";

    if (assigneeChanged || dueDateChanged || statusChanged) {
      for (const userId of fromAssigneeIds) await syncOverdueDiscipline(userId);
    }

    const occurredAt = new Date();
    await db.$transaction(async (tx) => {
      await tx.workCard.update({
        where: { id },
        data: {
          ...data,
          dueDate,
          startDate,
          teamId,
          ...(sortOrder != null ? { sortOrder } : {}),
          ...(completedAt !== undefined ? { completedAt } : {}),
        },
      });
      if (removed.length > 0) {
        await tx.workCardAssignee.deleteMany({ where: { cardId: id, email: { in: removed.map((r) => r.email) } } });
      }
      if (added.length > 0) {
        await tx.workCardAssignee.createMany({ data: added.map((a) => ({ cardId: id, email: a.email, userId: a.userId })) });
      }
      await recordWorkCardScoreEvent(tx, {
        cardId: id,
        title: data.title,
        label: data.label,
        actorUserId: user.id,
        eventType,
        fromDueAt: card.dueDate,
        toDueAt: dueDate,
        fromAssigneeIds,
        toAssigneeIds,
        fromTeamId: card.teamId,
        toTeamId: teamId,
        fromStatus: card.list.name,
        toStatus: targetList.name,
        createdAt: card.createdAt,
        occurredAt,
        ...(completedNow ? { completedAt: completedAt ?? occurredAt } : {}),
      });
    });
    if (assigneeChanged || dueDateChanged || statusChanged) {
      for (const userId of toAssigneeIds) await syncOverdueDiscipline(userId, occurredAt);
    }
    if (completedNow) {
      for (const userId of toAssigneeIds) await syncJourneyAchievements(userId);
    }
    // Chỉ báo cho người MỚI được thêm (notifyAssignees tự bỏ qua người thao tác và người chưa có tài khoản).
    if (assigneeChanged) await notifyAssignees(added, user, data.title);
    if (teamChanged && teamId) await notifyTeamShared(teamId, user, `${user.name ?? user.email ?? "Ai đó"} đã cấp quyền thẻ cho team của bạn`, data.title);
    revalidatePath("/workspace");
    revalidatePath("/analytics");
  });
}

const checklistItemSchema = z.object({
  id: z.string().min(1),
  text: z.string().trim().min(1).max(200),
  done: z.boolean(),
  description: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => v || undefined),
});

export async function updateWorkCardChecklist(id: string, checklist: { id: string; text: string; done: boolean; description?: string }[]) {
  return run(async () => {
    const user = await requireUser();
    const card = await db.workCard.findUnique({
      where: { id },
      select: { assignees: { select: { userId: true } }, teamId: true, list: { select: { name: true, board: { select: { userId: true } } } } },
    });
    if (!card) throw new UserError("VALIDATION");
    const userTeamIds = await getUserTeamIds(user.id);
    if (!canActOnCard(card, user.id, userTeamIds)) throw new UserError("VALIDATION");
    if (isDoneList(card.list.name) && !isBoardOwner(card.list.board, user.id)) throw new UserError("VALIDATION");
    const parsed = z.array(checklistItemSchema).max(50).parse(checklist);
    await db.workCard.update({ where: { id }, data: { checklist: parsed as Prisma.InputJsonValue } });
    revalidatePath("/workspace");
  });
}

const reorderCardIdsSchema = z.array(z.string().min(1)).min(1).max(200);

export async function reorderWorkCards(cardIds: string[]) {
  return run(async () => {
    const user = await requireUser();
    const ids = reorderCardIdsSchema.parse(cardIds);
    const userTeamIds = await getUserTeamIds(user.id);
    const cards = await db.workCard.findMany({
      where: { id: { in: ids } },
      select: { id: true, assignees: { select: { userId: true } }, teamId: true, list: { select: { board: { select: { userId: true } } } } },
    });
    if (cards.length !== ids.length) throw new UserError("VALIDATION");
    for (const card of cards) {
      if (!canActOnCard(card, user.id, userTeamIds)) throw new UserError("VALIDATION");
    }
    await db.$transaction(ids.map((id, index) => db.workCard.update({ where: { id }, data: { sortOrder: index } })));
    revalidatePath("/workspace");
  });
}

export async function moveWorkCard(id: string, toListId: string) {
  return run(async () => {
    const user = await requireUser();
    const card = await db.workCard.findUnique({
      where: { id },
      select: {
        title: true,
        label: true,
        dueDate: true,
        createdAt: true,
        assignees: { select: { userId: true } },
        teamId: true,
        completedAt: true,
        reviewerEmail: true,
        list: { select: { name: true, boardId: true, board: { select: { userId: true } } } },
      },
    });
    if (!card) throw new UserError("VALIDATION");
    const userTeamIds = await getUserTeamIds(user.id);
    if (!canActOnCard(card, user.id, userTeamIds)) throw new UserError("VALIDATION");
    const canApprove = canApproveCardNested(card, user.id, user.email);
    // Thẻ đã duyệt chỉ chủ bảng/người duyệt mới được di chuyển tiếp; và chỉ 2 vai trò đó mới được duyệt (chuyển vào Hoàn thành).
    if (isDoneList(card.list.name) && !canApprove) throw new UserError("VALIDATION");
    const toList = await db.workList.findUnique({ where: { id: toListId }, select: { name: true, boardId: true } });
    if (!toList || toList.boardId !== card.list.boardId) throw new UserError("VALIDATION");
    if (isDoneList(toList.name) && !canApprove) throw new UserError("VALIDATION");
    const count = await db.workCard.count({ where: { listId: toListId } });
    const occurredAt = new Date();
    const completedAt = isDoneList(toList.name) ? (card.completedAt ?? occurredAt) : null;
    const completedNow = !isDoneList(card.list.name) && isDoneList(toList.name) && !card.completedAt;
    const eventType = completedNow
      ? "CARD_COMPLETED"
      : isDoneList(card.list.name) && !isDoneList(toList.name)
        ? "CARD_REOPENED"
        : "CARD_MOVED";

    // Di chuyển thẻ KHÔNG đổi người phụ trách: tập trước = tập sau = người phụ trách hiện tại.
    // Không được truyền fromAssigneeIds rỗng ở đây — sổ điểm sẽ hiểu nhầm mọi người là "vừa được gắn"
    // (thưởng hoàn thành cùng ngày vô điều kiện, bỏ phạt trễ hạn).
    const assigneeIds = assigneeUserIds(card.assignees);
    for (const userId of assigneeIds) await syncOverdueDiscipline(userId);
    await db.$transaction(async (tx) => {
      await tx.workCard.update({ where: { id }, data: { listId: toListId, sortOrder: count, completedAt } });
      await recordWorkCardScoreEvent(tx, {
        cardId: id,
        title: card.title,
        label: card.label,
        actorUserId: user.id,
        eventType,
        fromDueAt: card.dueDate,
        toDueAt: card.dueDate,
        fromAssigneeIds: assigneeIds,
        toAssigneeIds: assigneeIds,
        fromTeamId: card.teamId,
        toTeamId: card.teamId,
        fromStatus: card.list.name,
        toStatus: toList.name,
        createdAt: card.createdAt,
        occurredAt,
        ...(completedNow ? { completedAt: completedAt ?? occurredAt } : {}),
      });
    });
    for (const userId of assigneeIds) await syncOverdueDiscipline(userId, occurredAt);
    if (completedNow) {
      for (const userId of assigneeIds) await syncJourneyAchievements(userId);
    }
    revalidatePath("/workspace");
    revalidatePath("/analytics");
  });
}

/** Đánh dấu hoàn thành nhanh 1 thẻ (nút tròn trước tên việc ở Hành trình/Tổng quan) — tự tìm
 * đúng cột "Hoàn thành" của bảng chứa thẻ, không cần nơi gọi biết trước listId. */
export async function completeWorkCardQuick(cardId: string) {
  return run(async () => {
    const user = await requireUser();
    const card = await db.workCard.findUnique({
      where: { id: cardId },
      select: { reviewerEmail: true, list: { select: { boardId: true, board: { select: { userId: true } } } } },
    });
    if (!card) throw new UserError("NOT_FOUND");
    // moveWorkCard chỉ cho chủ bảng/người duyệt duyệt vào Hoàn thành — báo rõ lý do thay vì để rơi về
    // "VALIDATION" chung chung (nút tròn này không hiện form để người dùng tự hiểu vì sao bị chặn).
    if (!canApproveCardNested(card, user.id, user.email)) throw new UserError("CANNOT_APPROVE_CARD");
    const doneList = await db.workList.findFirst({ where: { boardId: card.list.boardId, name: "listDone" } });
    if (!doneList) throw new UserError("VALIDATION");
    const res = await moveWorkCard(cardId, doneList.id);
    if (!res.ok) throw new UserError(res.error);
  });
}

/** Chuyển nhanh 1 thẻ sang cột "Xem lại" (nút tròn ở Top 3/Dashboard, cho người phụ trách không
 * phải chủ bảng/người duyệt) — gửi lên để chủ bảng hoặc người duyệt xét duyệt tiếp. */
export async function submitWorkCardForReview(cardId: string) {
  return run(async () => {
    const card = await db.workCard.findUnique({ where: { id: cardId }, select: { list: { select: { boardId: true } } } });
    if (!card) throw new UserError("NOT_FOUND");
    const reviewList = await db.workList.findFirst({ where: { boardId: card.list.boardId, name: "listReview" } });
    if (!reviewList) throw new UserError("VALIDATION");
    const res = await moveWorkCard(cardId, reviewList.id);
    if (!res.ok) throw new UserError(res.error);
  });
}

/** Nút tròn trơn trước tên thẻ trên Kanban — bấm để tự chuyển thẻ sang bước tiếp theo của quy
 * trình: Cần làm → Đang làm → Xem lại → Hoàn thành. Quá hạn và Xem lại dùng lại đúng logic
 * duyệt/gửi xem lại (chủ bảng/người duyệt mới được chuyển thẳng vào Hoàn thành, người phụ trách
 * thường chỉ gửi được sang Xem lại). Hoàn thành không còn bước tiếp theo nên không gọi được. */
export async function advanceWorkCardQuick(cardId: string) {
  return run(async () => {
    const user = await requireUser();
    const card = await db.workCard.findUnique({
      where: { id: cardId },
      select: { reviewerEmail: true, list: { select: { name: true, boardId: true, board: { select: { userId: true } } } } },
    });
    if (!card) throw new UserError("NOT_FOUND");
    const canApprove = canApproveCardNested(card, user.id, user.email);
    const fromName = card.list.name;
    let nextName: string | null;
    if (fromName === "listReview") {
      if (!canApprove) throw new UserError("CANNOT_APPROVE_CARD");
      nextName = "listDone";
    } else if (fromName === "listOverdue") {
      nextName = canApprove ? "listDone" : "listReview";
    } else if (fromName === "listToDo") {
      nextName = "listInProgress";
    } else if (fromName === "listInProgress") {
      nextName = "listReview";
    } else {
      nextName = null;
    }
    if (!nextName) throw new UserError("VALIDATION");
    const nextList = await db.workList.findFirst({ where: { boardId: card.list.boardId, name: nextName } });
    if (!nextList) throw new UserError("VALIDATION");
    const res = await moveWorkCard(cardId, nextList.id);
    if (!res.ok) throw new UserError(res.error);
  });
}

export async function deleteWorkCard(id: string) {
  return run(async () => {
    const user = await requireUser();
    const card = await db.workCard.findUnique({ where: { id }, select: { list: { select: { board: { select: { userId: true } } } } } });
    if (!card || !isBoardOwner(card.list.board, user.id)) throw new UserError("VALIDATION");
    await db.workCard.delete({ where: { id } });
    revalidatePath("/workspace");
  });
}

// ---------- Mở Chi tiết thẻ từ nơi khác (Hành trình, Tổng quan...) ----------

/** Gom mọi dữ liệu CardModal cần cho 1 thẻ cụ thể — để các trang khác (Hành trình, Tổng quan) mở
 * popup Chi tiết thẻ ngay tại chỗ, không cần điều hướng sang Workspace. */
export async function getWorkCardModalData(cardId: string) {
  return run(async () => {
    const user = await requireUser();
    const row = await db.workCard.findUnique({
      where: { id: cardId },
      include: {
        assignees: { select: { email: true, userId: true, user: { select: { name: true } } } },
        list: {
          select: {
            id: true,
            boardId: true,
            board: {
              select: { userId: true, lists: { select: { id: true, name: true }, orderBy: { sortOrder: "asc" } } },
            },
          },
        },
      },
    });
    if (!row) throw new UserError("NOT_FOUND");
    const userTeamIds = await getUserTeamIds(user.id);
    if (!canActOnCard({ assignees: row.assignees, teamId: row.teamId, list: { board: row.list.board } }, user.id, userTeamIds)) {
      throw new UserError("VALIDATION");
    }
    const canDelete = isBoardOwner(row.list.board, user.id);
    const canApprove = canApproveCard({ reviewerEmail: row.reviewerEmail }, row.list.board, user.id, user.email);
    const { t } = await getI18n();
    const w = t.work.workspace;
    const lists = row.list.board.lists.map((l) => ({ id: l.id, name: w[l.name as keyof typeof w] ?? l.name, rawName: l.name }));
    const doneListId = row.list.board.lists.find((l) => l.name === "listDone")?.id;
    const reviewListId = row.list.board.lists.find((l) => l.name === "listReview")?.id;
    const [teamsRaw, members] = await Promise.all([getUserTeams(user.id), getUserWorkspaceMembers(user.id)]);
    const teams = teamsRaw.map((team) => ({ id: team.id, name: team.department ? `${team.department.name} / ${team.name}` : team.name }));
    return {
      card: {
        id: row.id,
        boardId: row.list.boardId,
        listId: row.listId,
        label: row.label,
        title: row.title,
        description: row.description,
        assignees: row.assignees.map((a) => ({ email: a.email, userId: a.userId, name: a.user?.name ?? null })),
        teamId: row.teamId,
        reviewerEmail: row.reviewerEmail,
        canApprove,
        dueDate: row.dueDate ? row.dueDate.toISOString() : null,
        startDate: row.startDate ? row.startDate.toISOString() : null,
        completedAt: row.completedAt ? row.completedAt.toISOString() : null,
        priority: row.priority,
        sortOrder: row.sortOrder,
        checklist: Array.isArray(row.checklist) ? (row.checklist as unknown as ChecklistItem[]) : [],
      },
      lists,
      teams,
      members,
      reviewListId,
      doneListId,
      canDelete,
      timezone: user.timezone,
    };
  });
}

// ---------- Bình luận thẻ ----------

export async function listWorkCardComments(cardId: string) {
  return run(async () => {
    const user = await requireUser();
    const card = await db.workCard.findUnique({
      where: { id: cardId },
      select: { assignees: { select: { userId: true } }, teamId: true, list: { select: { board: { select: { userId: true } } } } },
    });
    if (!card) throw new UserError("VALIDATION");
    const userTeamIds = await getUserTeamIds(user.id);
    if (!canActOnCard(card, user.id, userTeamIds)) throw new UserError("VALIDATION");
    const comments = await getCardComments(cardId);
    return comments.map((c) => ({
      id: c.id,
      content: c.content,
      createdAt: c.createdAt.toISOString(),
      userName: c.user.name,
      userImage: c.user.image,
    }));
  });
}

export async function addWorkCardComment(cardId: string, content: string) {
  return run(async () => {
    const user = await requireUser();
    const card = await db.workCard.findUnique({
      where: { id: cardId },
      select: { title: true, assignees: { select: { userId: true } }, teamId: true, list: { select: { board: { select: { id: true, userId: true } } } } },
    });
    if (!card) throw new UserError("VALIDATION");
    const userTeamIds = await getUserTeamIds(user.id);
    if (!canActOnCard(card, user.id, userTeamIds)) throw new UserError("VALIDATION");
    const text = z.string().trim().min(1).max(1000).parse(content);
    await db.workCardComment.create({ data: { cardId, userId: user.id, content: text } });

    const notifyIds = new Set<string>();
    const board = card.list.board;
    if (board.userId !== user.id) notifyIds.add(board.userId);
    for (const a of card.assignees) if (a.userId && a.userId !== user.id) notifyIds.add(a.userId);
    if (card.teamId) {
      const members = await db.teamMember.findMany({ where: { teamId: card.teamId, userId: { not: user.id } }, select: { userId: true } });
      for (const m of members) notifyIds.add(m.userId);
    }
    const href = `/workspace?b=${board.id}&card=${cardId}`;
    for (const id of notifyIds) {
      await db.notification.create({
        data: {
          userId: id,
          actorId: user.id,
          type: "WORK_CARD_COMMENT",
          title: `${user.name ?? user.email ?? "Ai đó"} đã bình luận`,
          body: `${card.title}: ${text}`,
          href,
        },
      });
    }
    revalidatePath("/workspace");
  });
}

// ---------- Đính kèm thẻ ----------

const attachmentSchema = z.object({
  url: z
    .string()
    .trim()
    .url()
    .max(2000)
    .refine((u) => /^https?:\/\//i.test(u), "URL phải bắt đầu bằng http:// hoặc https://"),
  label: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((v) => v || null),
});

export async function listWorkCardAttachments(cardId: string) {
  return run(async () => {
    const user = await requireUser();
    const card = await db.workCard.findUnique({
      where: { id: cardId },
      select: { assignees: { select: { userId: true } }, teamId: true, list: { select: { board: { select: { userId: true } } } } },
    });
    if (!card) throw new UserError("VALIDATION");
    const userTeamIds = await getUserTeamIds(user.id);
    if (!canActOnCard(card, user.id, userTeamIds)) throw new UserError("VALIDATION");
    const attachments = await db.workCardAttachment.findMany({ where: { cardId }, orderBy: { createdAt: "asc" } });
    return attachments.map((a) => ({ id: a.id, url: a.url, label: a.label }));
  });
}

export async function addWorkCardAttachment(cardId: string, input: { url: string; label?: string }) {
  return run(async () => {
    const user = await requireUser();
    const card = await db.workCard.findUnique({
      where: { id: cardId },
      select: { assignees: { select: { userId: true } }, teamId: true, list: { select: { name: true, board: { select: { userId: true } } } } },
    });
    if (!card) throw new UserError("VALIDATION");
    const userTeamIds = await getUserTeamIds(user.id);
    if (!canActOnCard(card, user.id, userTeamIds)) throw new UserError("VALIDATION");
    if (isDoneList(card.list.name) && !isBoardOwner(card.list.board, user.id)) throw new UserError("VALIDATION");
    const data = attachmentSchema.parse(input);
    const count = await db.workCardAttachment.count({ where: { cardId } });
    if (count >= 10) throw new UserError("ATTACHMENT_LIMIT");
    await db.workCardAttachment.create({ data: { cardId, url: data.url, label: data.label } });
    revalidatePath("/workspace");
  });
}

export async function deleteWorkCardAttachment(id: string) {
  return run(async () => {
    const user = await requireUser();
    const attachment = await db.workCardAttachment.findUnique({
      where: { id },
      select: {
        card: { select: { assignees: { select: { userId: true } }, teamId: true, list: { select: { name: true, board: { select: { userId: true } } } } } },
      },
    });
    if (!attachment) throw new UserError("VALIDATION");
    const userTeamIds = await getUserTeamIds(user.id);
    if (!canActOnCard(attachment.card, user.id, userTeamIds)) throw new UserError("VALIDATION");
    if (isDoneList(attachment.card.list.name) && !isBoardOwner(attachment.card.list.board, user.id)) throw new UserError("VALIDATION");
    await db.workCardAttachment.delete({ where: { id } });
    revalidatePath("/workspace");
  });
}
