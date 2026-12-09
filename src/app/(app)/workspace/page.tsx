import type { Metadata } from "next";
import { getOptionalUser } from "@/lib/session";
import { getI18n } from "@/lib/i18n";
import { demoUser, demoBoards } from "@/lib/demo";
import { getAccessibleBoards, DEFAULT_LISTS } from "@/lib/work-queries";
import { getUserTeams, getUserWorkspaceMembers } from "@/lib/department-queries";
import { todayISO } from "@/lib/dates";
import { SplitHeading } from "@/components/ui/split-heading";
import { WorkspaceFilters } from "./workspace-filters";
import { NewTaskButton } from "./new-task-button";
import { WorkspaceLiveSync } from "./live-sync";
import { parseWorkView, poolListsByName } from "@/lib/work-view";
import type { ChecklistItem } from "@/lib/work-types";
import { canApproveCard } from "@/lib/work-permissions";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata: Metadata = { title: "Workspace" };

export default async function WorkspacePage({ searchParams }: { searchParams: Promise<{ card?: string; v?: string }> }) {
  const authedUser = await getOptionalUser();
  const { t } = await getI18n();
  const user = authedUser ?? demoUser();
  const w = t.work.workspace;
  const sp = await searchParams;
  const view = parseWorkView(sp.v);

  const [boards, teams, members] = authedUser
    ? await Promise.all([getAccessibleBoards(authedUser.id), getUserTeams(authedUser.id), getUserWorkspaceMembers(authedUser.id)])
    : [demoBoards(), [], []];
  const teamOptions = teams.map((t) => ({ id: t.id, name: t.department ? `${t.department.name} / ${t.name}` : t.name }));
  const today = todayISO(user.timezone);

  const boardsForList = boards.map((b) => ({
    id: b.id,
    name: b.name,
    lists: b.lists.map((l) => ({ id: l.id, name: l.name })),
  }));
  const boardListsByBoardId = Object.fromEntries(boardsForList.map((b) => [b.id, b.lists]));
  const canManageByBoardId = Object.fromEntries(boards.map((b) => [b.id, b.access === "owner"]));
  const ownedBoardsForNewTask = boardsForList.filter((b) => canManageByBoardId[b.id]);

  const pooled = poolListsByName(
    boards.map((b) =>
      b.lists.map((list) => ({
        name: list.name,
        color: list.color,
        cards: list.cards.map((card) => ({
          id: card.id,
          boardId: b.id,
          listId: card.listId,
          label: card.label,
          title: card.title,
          description: card.description,
          assignees: card.assignees,
          teamId: card.teamId,
          reviewerEmail: card.reviewerEmail,
          canApprove: canApproveCard(card, { userId: b.userId }, user.id, user.email),
          dueDate: card.dueDate ? card.dueDate.toISOString() : null,
          startDate: card.startDate ? card.startDate.toISOString() : null,
          completedAt: card.completedAt ? card.completedAt.toISOString() : null,
          priority: card.priority,
          sortOrder: card.sortOrder,
          checklist: Array.isArray(card.checklist) ? (card.checklist as unknown as ChecklistItem[]) : [],
        })),
      })),
    ),
    DEFAULT_LISTS,
  );
  const lists = pooled.map((l) => ({ id: l.name, name: l.name, color: l.color, cards: l.cards }));

  return (
    <>
      <WorkspaceLiveSync />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <SplitHeading text={w.title} className="text-2xl font-semibold sm:text-[2rem]" />
        <div className="flex items-center gap-2">
          {ownedBoardsForNewTask.length > 0 && <NewTaskButton boards={ownedBoardsForNewTask} teams={teamOptions} members={members} />}
        </div>
      </div>

      <WorkspaceFilters
        lists={lists}
        boardListsByBoardId={boardListsByBoardId}
        canManageByBoardId={canManageByBoardId}
        teams={teamOptions}
        members={members}
        timezone={user.timezone}
        today={today}
        weekStartsOn={user.weekStartsOn}
        openCardId={sp.card}
        view={view}
      />
    </>
  );
}
