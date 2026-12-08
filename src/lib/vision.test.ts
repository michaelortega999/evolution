import { describe, expect, it } from "vitest";
import {
  daysUntil, timelineElapsed, milestoneProgress, resolveLinks, visionSummary, isOwnImagePath, nextMilestone, parseLocalDate,
} from "./vision";
import { mergeEvolutionData, defaultData } from "./evolution-data";

const at = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h);

describe("vision local-date math", () => {
  it("counts days from the local date, even late at night", () => {
    expect(daysUntil("2026-12-01", at(2026, 11, 30, 23))).toBe(1);
    expect(daysUntil("2026-11-29", at(2026, 11, 30, 0))).toBe(-1);
    expect(daysUntil("bad", at(2026, 11, 30))).toBeNull();
    expect(parseLocalDate("2026-02-30")).toBeNull();
  });
  it("timeline elapsed share is clamped and null for invalid spans", () => {
    expect(timelineElapsed({ startDate: "2026-01-01", targetDate: "2026-01-11" }, at(2026, 1, 6))).toBeCloseTo(0.5);
    expect(timelineElapsed({ startDate: "2026-01-01", targetDate: "2026-01-11" }, at(2027, 1, 1))).toBe(1);
    expect(timelineElapsed({ startDate: "2026-02-01", targetDate: "2026-01-01" }, at(2026, 1, 6))).toBeNull();
  });
});

describe("vision progress and links", () => {
  it("no milestones means no ratio, not 0%", () => {
    expect(milestoneProgress([], "t1")).toEqual({ done: 0, total: 0, ratio: null });
    const ms = [
      { id: "a", timelineId: "t1", title: "a", date: "2026-01-01", done: true },
      { id: "b", timelineId: "t1", title: "b", date: "2026-02-01", done: false },
      { id: "c", timelineId: "t2", title: "c", date: "2026-02-01", done: true },
    ];
    expect(milestoneProgress(ms, "t1")).toEqual({ done: 1, total: 2, ratio: 0.5 });
    expect(nextMilestone(ms, at(2026, 1, 15))?.id).toBe("b");
  });
  it("links resolve to live records and count deleted ones", () => {
    const r = resolveLinks(["g1", "gone"], [{ id: "g1" }, { id: "g2" }]);
    expect(r.found.map((x) => x.id)).toEqual(["g1"]);
    expect(r.missing).toBe(1);
  });
  it("a new account is empty with zero counts", () => {
    expect(visionSummary(defaultData)).toMatchObject({ empty: true, boardItems: 0, milestonesTotal: 0 });
  });
  it("image paths must sit in the user's own folder", () => {
    expect(isOwnImagePath("u1/item/x.png", "u1")).toBe(true);
    expect(isOwnImagePath("u2/item/x.png", "u1")).toBe(false);
    expect(isOwnImagePath("u1/../u2/x.png", "u1")).toBe(false);
    expect(isOwnImagePath("u1/x.png", null)).toBe(false);
  });
});

describe("vision cloud merge", () => {
  it("keeps board items added on two devices and propagates deletes", () => {
    const item = (id: string) => ({ id, title: id, createdAt: "2026-01-01" });
    const base = { ...defaultData, visionBoard: [item("a"), item("b")] };
    const local = { ...base, visionBoard: [item("a"), item("b"), item("l")] };
    const remote = { ...base, visionBoard: [item("a"), item("r")] }; // b deleted elsewhere
    const out = mergeEvolutionData(base, local, remote);
    expect(out.visionBoard.map((x) => x.id).sort()).toEqual(["a", "l", "r"]);
  });
});

import { periodBounds, periodStats, periodCompletion, moveBoardItem, sortBoard, monthsOfYear, upsertMonth, monthId } from "./vision";

describe("time engine", () => {
  it("uses local calendar boundaries", () => {
    const now = at(2026, 11, 30, 12); // Monday
    expect(periodBounds("week", now).start).toEqual(at(2026, 11, 30));
    expect(periodBounds("quarter", now)).toEqual({ start: at(2026, 10, 1), end: at(2027, 1, 1) });
    expect(periodStats("year", now).daysRemaining).toBe(31);
    expect(periodStats("month", now).daysRemaining).toBe(0);
  });
  it("completion comes only from real milestones in the period", () => {
    expect(periodCompletion([], "month", at(2026, 11, 5)).ratio).toBeNull();
    const ms = [{ id: "a", title: "a", date: "2026-11-02", done: true }, { id: "b", title: "b", date: "2026-12-02", done: false }];
    expect(periodCompletion(ms, "month", at(2026, 11, 5))).toEqual({ done: 1, total: 1, ratio: 1 });
  });
});

describe("board order and months", () => {
  it("moves items and keeps a dense order", () => {
    const items: { id: string; createdAt: string; order?: number }[] = [{ id: "a", createdAt: "" }, { id: "b", createdAt: "" }, { id: "c", createdAt: "" }];
    const out = sortBoard(moveBoardItem(items, "c", 0));
    expect(out.map((x) => x.id)).toEqual(["c", "a", "b"]);
    expect(out.map((x) => x.order)).toEqual([0, 1, 2]);
  });
  it("months start blank and upsert with stable ids", () => {
    expect(monthsOfYear([], 2027).every((m) => m.record === null)).toBe(true);
    const r = upsertMonth<{ id: string; year: number; month: number; objective?: string }>([], 2027, 3, { objective: "x" });
    expect(r).toEqual([{ id: monthId(2027, 3), year: 2027, month: 3, objective: "x" }]);
    expect(upsertMonth(r, 2027, 3, { objective: "y" })).toHaveLength(1);
  });
});

describe("vision card to goal", () => {
  it("copies title and date, maps focus to a goal category, starts at 0%", async () => {
    const { goalFromVisionCard, goalCategoryFor, linkGoal } = await import("./vision");
    expect(goalFromVisionCard({ title: " Trip to Japan ", focusArea: "Travel", targetDate: "2027-06-01" }, "g1")).toEqual({
      id: "g1", title: "Trip to Japan", category: "Hobby", target: 100, current: 0, unit: "%", deadline: "2027-06-01", completed: false,
    });
    expect(goalCategoryFor("Investing")).toBe("Trading");
    expect(goalCategoryFor(undefined)).toBe("Hobby");
    expect(linkGoal({ goalIds: ["a", "b"] }, "b").goalIds).toEqual(["b", "a"]);
    expect(linkGoal({ goalIds: undefined } as { goalIds?: string[] }, "c").goalIds).toEqual(["c"]);
  });
});
