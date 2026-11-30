import { test } from "node:test";
import assert from "node:assert/strict";
import { dayOfWeek, monthBounds } from "./dates";
import { parseWorkView, flattenCards, sortRows, buildMonthCells, groupCardsByDate, poolListsByName, reorderIds, timeRangeFor } from "./work-view";

test("parseWorkView returns the value when valid", () => {
  assert.equal(parseWorkView("list"), "list");
  assert.equal(parseWorkView("calendar"), "calendar");
  assert.equal(parseWorkView("kanban"), "kanban");
});

test("parseWorkView defaults to kanban for missing or invalid values", () => {
  assert.equal(parseWorkView(undefined), "kanban");
  assert.equal(parseWorkView(""), "kanban");
  assert.equal(parseWorkView("table"), "kanban");
});

type TestCard = { id: string; title: string; dueDate: string | null };
const lists = [
  { id: "l1", name: "listToDo", color: "mist", cards: [{ id: "a", title: "B card", dueDate: "2026-11-20T00:00:00.000Z" } as TestCard] },
  { id: "l2", name: "listDone", color: "jade", cards: [
    { id: "b", title: "A card", dueDate: null } as TestCard,
    { id: "c", title: "C card", dueDate: "2026-11-05T00:00:00.000Z" } as TestCard,
  ] },
];

test("flattenCards preserves list identity on every row, in list-then-card order", () => {
  const rows = flattenCards(lists);
  assert.deepEqual(rows.map((r) => r.card.id), ["a", "b", "c"]);
  assert.equal(rows[0].listId, "l1");
  assert.equal(rows[0].listName, "listToDo");
  assert.equal(rows[0].listColor, "mist");
});

test("sortRows by due date ascending puts undated cards last", () => {
  const rows = sortRows(flattenCards(lists), "due", "asc");
  assert.deepEqual(rows.map((r) => r.card.id), ["c", "a", "b"]);
});

test("sortRows by due date descending still puts undated cards last", () => {
  const rows = sortRows(flattenCards(lists), "due", "desc");
  assert.deepEqual(rows.map((r) => r.card.id), ["a", "c", "b"]);
});

test("sortRows by title respects direction", () => {
  const asc = sortRows(flattenCards(lists), "title", "asc");
  assert.deepEqual(asc.map((r) => r.card.id), ["b", "a", "c"]);
  const desc = sortRows(flattenCards(lists), "title", "desc");
  assert.deepEqual(desc.map((r) => r.card.id), ["c", "a", "b"]);
});

test("sortRows does not mutate its input array", () => {
  const original = flattenCards(lists);
  const originalOrder = original.map((r) => r.card.id);
  sortRows(original, "title", "desc");
  assert.deepEqual(original.map((r) => r.card.id), originalOrder);
});

test("buildMonthCells pads to a multiple of 7 and starts on the configured weekday", () => {
  const cells = buildMonthCells(2026, 11, 1);
  assert.equal(cells.length % 7, 0);
  const { from } = monthBounds(2026, 11);
  const expectedLead = (dayOfWeek(from) - 1 + 7) % 7;
  for (let i = 0; i < expectedLead; i++) assert.equal(cells[i], null);
  assert.equal(cells[expectedLead], from);
});

test("groupCardsByDate buckets dated cards by local-timezone date and keeps undated separately", () => {
  const rows = flattenCards(lists); // "a" due 2026-11-20, "b" undated, "c" due 2026-11-05
  const { byDate, undated } = groupCardsByDate(rows, "Asia/Ho_Chi_Minh");
  assert.equal(undated.length, 1);
  assert.equal(undated[0].card.id, "b");
  assert.equal(byDate["2026-11-20"]?.[0]?.card.id, "a");
  assert.equal(byDate["2026-11-05"]?.[0]?.card.id, "c");
});

type TestPoolCard = { id: string; sortOrder: number };
const poolOrder = [
  { name: "listToDo", color: "muted" },
  { name: "listDone", color: "jade" },
];

test("poolListsByName merges same-named lists across boards, in order's sequence", () => {
  const boardA = [{ name: "listToDo", color: "muted", cards: [{ id: "a1", sortOrder: 0 }] }];
  const boardB = [
    { name: "listToDo", color: "muted", cards: [{ id: "b1", sortOrder: 1 }] },
    { name: "listDone", color: "jade", cards: [{ id: "b2", sortOrder: 0 }] },
  ];
  const pooled = poolListsByName<TestPoolCard>([boardA, boardB], poolOrder);
  assert.deepEqual(pooled.map((l) => l.name), ["listToDo", "listDone"]);
  assert.deepEqual(pooled[0]!.cards.map((c) => c.id), ["a1", "b1"]);
  assert.deepEqual(pooled[1]!.cards.map((c) => c.id), ["b2"]);
});

test("poolListsByName treats a board missing a named list as contributing no cards for it", () => {
  const boardWithoutDone = [{ name: "listToDo", color: "muted", cards: [{ id: "x", sortOrder: 0 }] }];
  const pooled = poolListsByName<TestPoolCard>([boardWithoutDone], poolOrder);
  assert.deepEqual(pooled[1]!.cards, []);
});

test("poolListsByName sorts a group's merged cards by sortOrder, across boards", () => {
  const boardA = [{ name: "listToDo", color: "muted", cards: [{ id: "a-high", sortOrder: 5 }] }];
  const boardB = [{ name: "listToDo", color: "muted", cards: [{ id: "b-low", sortOrder: 1 }] }];
  const pooled = poolListsByName<TestPoolCard>([boardA, boardB], poolOrder);
  assert.deepEqual(pooled[0]!.cards.map((c) => c.id), ["b-low", "a-high"]);
});

test("reorderIds moves the dragged id to just before the target id", () => {
  assert.deepEqual(reorderIds(["a", "b", "c", "d"], "d", "b"), ["a", "d", "b", "c"]);
  assert.deepEqual(reorderIds(["a", "b", "c", "d"], "a", "c"), ["b", "a", "c", "d"]);
});

test("reorderIds can insert the dragged id just after the target id, including to the last position", () => {
  assert.deepEqual(reorderIds(["a", "b", "c", "d"], "a", "c", "after"), ["b", "c", "a", "d"]);
  assert.deepEqual(reorderIds(["a", "b", "c", "d"], "a", "d", "after"), ["b", "c", "d", "a"]);
});

test("reorderIds is a no-op copy when ids are equal or missing", () => {
  assert.deepEqual(reorderIds(["a", "b"], "a", "a"), ["a", "b"]);
  assert.deepEqual(reorderIds(["a", "b"], "z", "b"), ["a", "b"]);
});

test("reorderIds does not mutate its input array", () => {
  const original = ["a", "b", "c"];
  reorderIds(original, "c", "a");
  assert.deepEqual(original, ["a", "b", "c"]);
});

test("timeRangeFor returns null for 'all' (no filter)", () => {
  assert.equal(timeRangeFor("all", "2026-11-30", 1), null);
});

test("timeRangeFor 'today' is a single-day range", () => {
  assert.deepEqual(timeRangeFor("today", "2026-11-30", 1), { from: "2026-11-30", to: "2026-11-30" });
});

test("timeRangeFor 'thisWeek'/'lastWeek' respect weekStartsOn and are 7 days apart", () => {
  // 2026-11-30 is a Monday; weekStartsOn=1 (Monday) means this week starts on it.
  assert.deepEqual(timeRangeFor("thisWeek", "2026-11-30", 1), { from: "2026-11-30", to: "2026-12-06" });
  assert.deepEqual(timeRangeFor("lastWeek", "2026-11-30", 1), { from: "2026-11-23", to: "2026-11-29" });
});

test("timeRangeFor 'thisMonth'/'lastMonth' span the full calendar month", () => {
  assert.deepEqual(timeRangeFor("thisMonth", "2026-11-30", 1), { from: "2026-11-01", to: "2026-11-30" });
  assert.deepEqual(timeRangeFor("lastMonth", "2026-11-30", 1), { from: "2026-10-01", to: "2026-10-31" });
});

test("timeRangeFor 'lastMonth' rolls back over a year boundary", () => {
  assert.deepEqual(timeRangeFor("lastMonth", "2026-01-15", 1), { from: "2025-12-01", to: "2025-12-31" });
});

test("timeRangeFor 'thisQuarter' spans the current 3-month calendar quarter", () => {
  assert.deepEqual(timeRangeFor("thisQuarter", "2026-11-30", 1), { from: "2026-10-01", to: "2026-12-31" });
  assert.deepEqual(timeRangeFor("thisQuarter", "2026-02-10", 1), { from: "2026-01-01", to: "2026-03-31" });
});
