# Thói quen gắn với mục tiêu — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a person pick existing habits in the goal form (create + edit) so that ticking those habits done each day automatically adds to the goal's `currentValue`.

**Architecture:** Reuse the existing one-to-many `Habit.goalId` relation — no schema change. The goal form gets a multi-select of the user's habits; submitting a goal re-points the selected habits' `goalId` at it (and detaches any it dropped). `toggleHabit()` already computes a `wasDone`/`nowDone` transition (used today to award journey XP); the same transition now also nudges the linked goal's `currentValue` by ±1, reusing `setGoalValue()`'s auto-complete-on-reaching-target convention.

**Tech Stack:** Next.js App Router server actions + Prisma, as the rest of the app. The project has no test runner or test files anywhere (checked: no `*.test.*`, no vitest/jest config) — verification steps below use `tsc --noEmit` and manual exercise through the dev server (curl / Playwright), matching how the rest of this codebase is validated, instead of literal unit tests.

**Spec:** Short design agreed in conversation (no separate spec file) — see the chat message beginning "Thiết kế ngắn gọn, dựa trên code hiện có..." for the full text. Summary: habit form stays as-is; the goal form (create + edit) gets a "Thói quen hỗ trợ" multi-select; a linked habit's daily done/undone transition moves the goal's `currentValue` by ±1 (clamped at 0); this only shows as a visible % for goals that have a `targetValue`; no retroactive backfill; unlinking/deleting a habit does not reverse value already earned.

## Global Constraints

- No Prisma schema migration — reuse `Habit.goalId` and `Goal.currentValue` as-is.
- A habit belongs to at most one goal at a time; selecting it under a different goal moves it (never a silent duplicate link).
- Only *future* done/undone transitions count — no backfill of a habit's history when first linked.
- `currentValue` must never go negative.
- Match existing code conventions: `run()`-wrapped server actions, `useAction()` on the client, `revalidatePath()` after writes, Vietnamese default copy with an English mirror in `src/lib/i18n/en.ts`.

## Review Focus

- **Habit already linked to a different goal, re-picked here:** selecting it in this goal's form must move it (clear the old link), not create any duplicate or silently fail — exercised in Task 2's manual check.
- **Un-ticking a habit that was done today:** must subtract 1 from the goal's `currentValue`, not just skip the update — exercised in Task 3.
- **Goal has no `targetValue`:** `currentValue` must still update in the background without crashing anything that reads `goalProgress()` (which ignores `currentValue` when there's no target) — exercised in Task 3.
- **`currentValue` would go negative** (e.g. a habit's count was adjusted some other way before the undone transition fires): the decrement must clamp at 0, never write a negative value — exercised in Task 3.
- **Deselecting every habit when editing a goal** (`habitIds: []`): must detach all previously-linked habits, not leave stale links — exercised in Task 2.

---

## Task 1: `getHabitOptions()` query

**Files:**
- Modify: `src/lib/queries.ts`

**Interfaces:**
- Produces: `getHabitOptions(user: CurrentUser): Promise<HabitOption[]>` and `export type HabitOption = { id: string; name: string; color: string; goalId: string | null; goal: { id: string; title: string } | null }` — consumed by Task 2 (goal form) and Task 4 (page wiring).

- [ ] **Step 1: Add `getHabitOptions` next to `getGoalOptions` in `src/lib/queries.ts`**

```ts
export async function getHabitOptions(user: CurrentUser) {
  return db.habit.findMany({
    where: { userId: user.id, archivedAt: null },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, name: true, color: true, goalId: true, goal: { select: { id: true, title: true } } },
  });
}
export type HabitOption = Awaited<ReturnType<typeof getHabitOptions>>[number];
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit -p tsconfig.json`
Expected: no new errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/queries.ts
git commit -m "feat(goals): add getHabitOptions query for the goal-habit picker"
```

---

## Task 2: Goal form habit picker + linking on save

**Files:**
- Modify: `src/components/goals.tsx` (`GoalForm`, `NewGoalButton`, `GoalControls`)
- Modify: `src/actions/goals.ts` (`createGoal`, `updateGoal`)
- Modify: `src/app/(app)/goals/page.tsx`
- Modify: `src/app/(app)/goals/[id]/page.tsx`
- Modify: `src/lib/demo.ts` (guest fixture)
- Modify: `src/lib/i18n/vi.ts`, `src/lib/i18n/en.ts`

**Interfaces:**
- Consumes: `HabitOption` and `getHabitOptions()` from Task 1.
- Produces: `GoalInput` now includes `habitIds: string[]`. `GoalForm`/`NewGoalButton`/`GoalControls` all take a new required prop `habitOptions: HabitOption[]`.

- [ ] **Step 1: Add i18n strings**

In `src/lib/i18n/vi.ts`, inside the `goals` section (near `linkedHabits`):

```ts
habitsHint: "Mỗi lần tick hoàn thành các thói quen này sẽ cộng thêm vào Chỉ số đích. Chỉ hiện % tiến độ nếu mục tiêu có đặt Chỉ số đích.",
habitsEmpty: "Bạn chưa có thói quen nào.",
habitLinkedElsewhere: "đang gắn với {goal}",
```

Mirror the same three keys (translated) in `src/lib/i18n/en.ts`'s `goals` section, e.g.:

```ts
habitsHint: "Ticking these habits done adds to the target value. Only goals with a target value show it as a %.",
habitsEmpty: "You don't have any habits yet.",
habitLinkedElsewhere: "linked to {goal}",
```

- [ ] **Step 2: Extend `goalSchema` in `src/actions/goals.ts` with `habitIds`**

Add `habitIds: z.array(z.string()).max(50).default([])` to the object passed to `z.object({...})` (before `.transform`). The `.transform` callback already spreads `g` into its return value, so `habitIds` survives the transform untouched — no other change needed there.

- [ ] **Step 3: Add `syncGoalHabits()` helper and call it from `createGoal`/`updateGoal`**

```ts
async function syncGoalHabits(userId: string, goalId: string, habitIds: string[]) {
  await db.habit.updateMany({ where: { userId, goalId }, data: { goalId: null } });
  if (habitIds.length) {
    await db.habit.updateMany({ where: { userId, id: { in: habitIds }, archivedAt: null }, data: { goalId } });
  }
}
```

In `createGoal`, destructure `const { habitIds, ...goalData } = goalSchema.parse(input);`, pass `goalData` (not `data`) to `db.goal.create({ data: { ...goalData, userId: user.id } })`, then after creating, `await syncGoalHabits(user.id, goal.id, habitIds);` and add `revalidatePath("/habits");`.

In `updateGoal`, same destructuring, pass `goalData` to `db.goal.updateMany(...)`, then `await syncGoalHabits(user.id, id, habitIds);` and add `revalidatePath("/habits");`.

- [ ] **Step 4: Add the habit picker to `GoalForm`**

Add `habitOptions: HabitOption[]` to `GoalForm`'s props. Add local state `const [habitIds, setHabitIds] = useState<string[]>(initial?.habitIds ?? [])` and a toggle function `const toggleHabitId = (id: string) => setHabitIds((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));`. Include `habitIds` in the object passed to `onSubmit`.

Render a `<fieldset className="field">` below the color picker, styled like the existing days-of-week toggle group in `HabitForm` (`src/components/habits.tsx`, the `days.includes(d)` buttons): a legend showing `t.goals.linkedHabits`, a `<p className="text-xs text-muted">{t.goals.habitsHint}</p>`, then either `t.goals.habitsEmpty` (if `habitOptions.length === 0`) or a `flex flex-wrap gap-1.5` of toggle buttons — one per habit, `aria-pressed={habitIds.includes(h.id)}`, same `bg-ink text-bg` / `bg-surface-2 text-ink-2` selected-state classes as the days-of-week picker. For a habit whose `goalId` is set and not equal to `selfId` and not already in `habitIds`, append a small `<span className="ml-1 text-xs text-muted">({fmt(t.goals.habitLinkedElsewhere, { goal: h.goal!.title })})</span>` inside the button.

- [ ] **Step 5: Thread `habitOptions` through `NewGoalButton` and `GoalControls`**

`NewGoalButton`: add `habitOptions: HabitOption[]` to its props, pass through to `<GoalForm habitOptions={habitOptions} .../>`.

`GoalControls`: add `habitOptions: HabitOption[]` to its props. When building `initial` for the edit `<GoalForm>`, add `habitIds: habitOptions.filter((h) => h.goalId === goal.id).map((h) => h.id)`. Pass `habitOptions={habitOptions}` to `<GoalForm>`.

- [ ] **Step 6: Add a demo fixture for the guest path**

In `src/lib/demo.ts`, add `demoHabitOptions(): HabitOption[]` returning a small fixture (map `demoHabits()`'s names/colors to `{id, name, color, goalId: null, goal: null}`), exported next to `demoGoalOptions`.

- [ ] **Step 7: Wire `habitOptions` through `src/app/(app)/goals/page.tsx`**

Change the existing destructuring (currently `const [goals, options] = authedUser ? await Promise.all([getGoals(...), getGoalOptions(...)]) : [demoGoals(year)..., demoGoalOptions()];`) to a 3-way one: `const [goals, options, habitOptions] = authedUser ? await Promise.all([getGoals(authedUser, { year, horizon }), getGoalOptions(authedUser), getHabitOptions(authedUser)]) : [demoGoals(year).filter((g) => !horizon || g.horizon === horizon), demoGoalOptions(), demoHabitOptions()];`. Add `habitOptions={habitOptions}` to both `<NewGoalButton>` call sites in this file (the `PageHeader` action and the empty-state CTA).

- [ ] **Step 8: Wire `habitOptions` through `src/app/(app)/goals/[id]/page.tsx`**

Change `const [data, options] = await Promise.all([getGoalDetail(user, id), getGoalOptions(user)]);` to a 3-way `Promise.all` that also calls `getHabitOptions(user)`, binding the result to `habitOptions`. Pass `habitOptions={habitOptions}` to `<GoalControls>` and to the one `<NewGoalButton>` call site on this page (inside the "child goals" `<aside>` section).

- [ ] **Step 9: Verify**

Run: `npx tsc --noEmit -p tsconfig.json` — expect no errors.

Start the dev server, sign in (or use the dev login), open `/goals`, create a goal with a `targetValue` set and one habit picked, confirm the habit now shows `goalId` pointing at it (check via the habit's edit form — its "Hỗ trợ mục tiêu" select should show the new goal). Edit the goal again, uncheck the habit, save, confirm the habit's goal select reverts to "Không có". Pick the same habit under a *second* goal and confirm the first goal's edit form no longer shows it checked.

- [ ] **Step 10: Commit**

```bash
git add src/components/goals.tsx src/actions/goals.ts "src/app/(app)/goals/page.tsx" "src/app/(app)/goals/[id]/page.tsx" src/lib/demo.ts src/lib/i18n/vi.ts src/lib/i18n/en.ts
git commit -m "feat(goals): pick related habits in the goal form"
```

---

## Task 3: Habit completion moves the linked goal's progress

**Files:**
- Modify: `src/actions/habits.ts` (`toggleHabit`)

**Interfaces:**
- Consumes: `habit.goalId` (already present on the `habit` row `toggleHabit()` loads — no query change needed).
- Produces: nothing new consumed elsewhere; this is the terminal task.

- [ ] **Step 1: Add the goal-value nudge to `toggleHabit()`**

Directly after the existing `nowDone`/`wasDone` XP block (the `if (nowDone && !wasDone) {...} else if (!nowDone && wasDone) {...}` for `journeyXPTransaction`), add:

```ts
if (habit.goalId && nowDone !== wasDone) {
  const delta = nowDone ? 1 : -1;
  await db.$transaction(async (tx) => {
    const goal = await tx.goal.findUnique({ where: { id: habit.goalId! }, select: { currentValue: true, targetValue: true, status: true } });
    if (!goal) return;
    const nextValue = Math.max(0, goal.currentValue + delta);
    const reached = goal.targetValue != null && nextValue >= goal.targetValue;
    await tx.goal.update({
      where: { id: habit.goalId! },
      data: { currentValue: nextValue, ...(reached && goal.status === "ACTIVE" ? { status: "COMPLETED", completedAt: new Date() } : {}) },
    });
  });
  revalidatePath("/goals", "layout");
  revalidatePath("/dashboard");
}
```

Add `revalidatePath` to the existing `next/cache` import at the top of the file if it isn't imported yet.

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit -p tsconfig.json`
Expected: no new errors.

- [ ] **Step 3: Manual verification**

With the goal + linked habit created in Task 2 (goal has a `targetValue`, say 5, `currentValue` 0): on `/habits`, tick the linked habit done for today. Open `/goals/<id>` and confirm `currentValue` is now 1 and the progress ring moved. Untick it on `/habits`; confirm the goal's `currentValue` drops back to 0 and status doesn't flip to completed. Tick it done 5 times across days (or temporarily lower `targetValue` to 1 to check the single-tick path) and confirm the goal auto-completes exactly like `setGoalValue()` already does when reaching target.

- [ ] **Step 4: Commit**

```bash
git add src/actions/habits.ts
git commit -m "feat(goals): completing a linked habit updates the goal's current value"
```

---

## Self-Review Notes

- **Spec coverage:** habit picker in goal form (Task 2), linking/unlinking semantics (Task 2 Steps 3–5), progress nudge on done/undone (Task 3), hint copy for goals without a target (Task 2 Step 1/4), no retroactive backfill (Task 3 only reacts to the live toggle transition, never scans history) — all covered.
- **Review Focus** items each map to a manual check above (re-linking a habit, un-ticking, no-target goal, negative clamp, deselect-all).
- No schema migration, no new test framework introduced — matches the project's existing (test-free) convention.
