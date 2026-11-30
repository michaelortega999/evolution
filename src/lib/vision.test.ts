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
