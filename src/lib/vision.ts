// Pure Vision helpers: local-date math, progress and link resolution. No storage, no clock reads
// except through the `now` argument, so every value is derived from the device's local date.
import { localISO } from "./utils";
import type {
  Goal,
  GoalCategory,
  VisionFocus,
  VisionBoardItem,
  VisionMilestone,
  VisionReflection,
  VisionTimeline,
} from "./evolution-data";

const DAY = 86_400_000;
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Local midnight for a YYYY-MM-DD key (null when invalid). */
export function parseLocalDate(iso: string | undefined): Date | null {
  if (!iso || !ISO_RE.test(iso)) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const out = new Date(y, m - 1, d);
  return out.getFullYear() === y && out.getMonth() === m - 1 && out.getDate() === d ? out : null;
}

/** Whole local days from today to `iso` (negative when past). Null for an invalid date. */
export function daysUntil(iso: string | undefined, now: Date = new Date()): number | null {
  const t = parseLocalDate(iso);
  const today = parseLocalDate(localISO(now));
  if (!t || !today) return null;
  return Math.round((t.getTime() - today.getTime()) / DAY);
}

/** Share of the timeline's local-date span already elapsed, 0–1. Null when the dates are invalid. */
export function timelineElapsed(t: Pick<VisionTimeline, "startDate" | "targetDate">, now: Date = new Date()): number | null {
  const s = parseLocalDate(t.startDate), e = parseLocalDate(t.targetDate), today = parseLocalDate(localISO(now));
  if (!s || !e || !today || e.getTime() < s.getTime()) return null;
  if (e.getTime() === s.getTime()) return today.getTime() >= e.getTime() ? 1 : 0;
  return Math.min(1, Math.max(0, (today.getTime() - s.getTime()) / (e.getTime() - s.getTime())));
}

/** Milestone completion for one timeline. ratio is null when it has no milestones (never a fake 0%). */
export function milestoneProgress(milestones: VisionMilestone[], timelineId: string) {
  const own = milestones.filter((m) => m.timelineId === timelineId);
  const done = own.filter((m) => m.done).length;
  return { done, total: own.length, ratio: own.length ? done / own.length : null };
}

/** Milestones of a timeline, soonest first. */
export function timelineMilestones(milestones: VisionMilestone[], timelineId: string): VisionMilestone[] {
  return milestones.filter((m) => m.timelineId === timelineId).sort((a, b) => a.date.localeCompare(b.date));
}

/** Resolve linked ids against the live records; ids whose record was deleted are counted, never copied. */
export function resolveLinks<T extends { id: string }>(ids: string[] | undefined, records: T[]) {
  const byId = new Map(records.map((r) => [r.id, r]));
  const found: T[] = [];
  let missing = 0;
  for (const id of ids ?? []) {
    const r = byId.get(id);
    if (r) found.push(r);
    else missing++;
  }
  return { found, missing };
}

/** Next open milestone on or after today across all timelines. */
export function nextMilestone(milestones: VisionMilestone[], now: Date = new Date()): VisionMilestone | null {
  const today = localISO(now);
  return milestones.filter((m) => !m.done && m.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;
}

/** Counts taken only from stored records. */
export function visionSummary(d: {
  visionBoard: VisionBoardItem[];
  visionTimelines: VisionTimeline[];
  visionMilestones: VisionMilestone[];
  visionReflections: VisionReflection[];
}) {
  return {
    boardItems: d.visionBoard.length,
    timelines: d.visionTimelines.length,
    milestonesDone: d.visionMilestones.filter((m) => m.done).length,
    milestonesTotal: d.visionMilestones.length,
    reflections: d.visionReflections.length,
    empty:
      !d.visionBoard.length && !d.visionTimelines.length && !d.visionMilestones.length && !d.visionReflections.length,
  };
}

/** Image paths must live in the signed-in user's own folder. */
export function isOwnImagePath(path: string | undefined, userId: string | null | undefined): boolean {
  return !!path && !!userId && path.startsWith(`${userId}/`) && !path.includes("..");
}

// ---------- Time Engine (local calendar boundaries) ----------
export type VisionPeriod = "week" | "month" | "quarter" | "year";

/** [start, end) of the local week (Mon), month, quarter or year containing `now`. */
export function periodBounds(period: VisionPeriod, now: Date = new Date()): { start: Date; end: Date } {
  const y = now.getFullYear(), m = now.getMonth();
  if (period === "week") {
    const start = new Date(y, m, now.getDate() - ((now.getDay() + 6) % 7));
    return { start, end: new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7) };
  }
  if (period === "month") return { start: new Date(y, m, 1), end: new Date(y, m + 1, 1) };
  if (period === "quarter") { const q = Math.floor(m / 3) * 3; return { start: new Date(y, q, 1), end: new Date(y, q + 3, 1) }; }
  return { start: new Date(y, 0, 1), end: new Date(y + 1, 0, 1) };
}

/** Time elapsed in the period (not goal progress) and whole local days remaining after today. */
export function periodStats(period: VisionPeriod, now: Date = new Date()) {
  const { start, end } = periodBounds(period, now);
  const elapsed = Math.min(1, Math.max(0, (now.getTime() - start.getTime()) / (end.getTime() - start.getTime())));
  const lastDay = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1);
  const daysRemaining = Math.max(0, daysUntil(localISO(lastDay), now) ?? 0);
  return { start, end, elapsed, daysRemaining };
}

/** Real completion of milestones dated inside the period; null when none exist (never invented). */
export function periodCompletion(milestones: VisionMilestone[], period: VisionPeriod, now: Date = new Date()) {
  const { start, end } = periodBounds(period, now);
  const a = localISO(start), z = localISO(new Date(end.getTime() - 1));
  const inP = milestones.filter((m) => m.date >= a && m.date <= z);
  const done = inP.filter((m) => m.done).length;
  return { done, total: inP.length, ratio: inP.length ? done / inP.length : null };
}

/** Upcoming open milestones, soonest first. */
export function upcomingMilestones(milestones: VisionMilestone[], now: Date = new Date(), limit = 3): VisionMilestone[] {
  const today = localISO(now);
  return milestones.filter((m) => !m.done && m.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, limit);
}

// ---------- Board ordering ----------
export function sortBoard<T extends { order?: number; createdAt?: string }>(items: T[]): T[] {
  return items
    .map((x, i) => ({ x, i }))
    .sort((a, b) => (a.x.order ?? a.i) - (b.x.order ?? b.i) || a.i - b.i)
    .map(({ x }) => x);
}
/** Move one item to a new index; every item gets an explicit, dense order. */
export function moveBoardItem<T extends { id: string; order?: number; createdAt?: string }>(items: T[], id: string, toIndex: number): T[] {
  const list = sortBoard(items);
  const from = list.findIndex((x) => x.id === id);
  if (from < 0) return items;
  const to = Math.max(0, Math.min(list.length - 1, toIndex));
  const [it] = list.splice(from, 1);
  list.splice(to, 0, it);
  return list.map((x, i) => ({ ...x, order: i }));
}

// ---------- Annual timeline ----------
export const monthId = (year: number, month: number) => `vm-${year}-${String(month).padStart(2, "0")}`;
export function monthsOfYear<T extends { year: number; month: number }>(records: T[], year: number) {
  const by = new Map(records.filter((r) => r.year === year).map((r) => [r.month, r]));
  return Array.from({ length: 12 }, (_, i) => ({ month: i + 1, record: by.get(i + 1) ?? null }));
}
/** Patch a month record, creating it with a stable id on first edit. */
export function upsertMonth<T extends { id: string; year: number; month: number }>(records: T[], year: number, month: number, patch: Partial<T>): T[] {
  const id = monthId(year, month);
  const cur = records.find((r) => r.id === id);
  if (cur) return records.map((r) => (r.id === id ? { ...r, ...patch } : r));
  return [...records, { id, year, month, ...patch } as T];
}

/** Goals only have six categories; map each Vision focus area to the closest one. */
const GOAL_CATEGORY: Record<VisionFocus, GoalCategory> = {
  Fitness: "Fitness", Nutrition: "Nutrition", Wealth: "Wealth", Investing: "Trading", Trading: "Trading",
  Business: "Business", Hobby: "Hobby", Travel: "Hobby", Journal: "Hobby", "Personal Goals": "Hobby",
};
export const goalCategoryFor = (focus: VisionFocus | undefined): GoalCategory => (focus ? GOAL_CATEGORY[focus] : "Hobby");

/** A new, unfinished goal for a Vision card: same title and target date, tracked as 0-100%. */
export function goalFromVisionCard(item: Pick<VisionBoardItem, "title" | "focusArea" | "targetDate">, id: string): Goal {
  return {
    id, title: item.title.trim().slice(0, 100) || "Vision goal", category: goalCategoryFor(item.focusArea),
    target: 100, current: 0, unit: "%", deadline: item.targetDate ?? "", completed: false,
  };
}

/** Card with a goal id linked first, keeping earlier links and never duplicating one. */
export function linkGoal<T extends Pick<VisionBoardItem, "goalIds">>(item: T, goalId: string): T {
  return { ...item, goalIds: [goalId, ...(item.goalIds ?? []).filter((g) => g !== goalId)] };
}
