// Pure Vision helpers: local-date math, progress and link resolution. No storage, no clock reads
// except through the `now` argument, so every value is derived from the device's local date.
import { localISO } from "./utils";
import type {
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
