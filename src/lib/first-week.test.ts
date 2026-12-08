import { describe, expect, it } from "vitest";
import { defaultData } from "./evolution-data";
import { firstWeekSteps, showFirstWeek } from "./first-week";

describe("first-week checklist", () => {
  it("starts with four open steps and shows", () => {
    expect(firstWeekSteps(defaultData).map((s) => s.done)).toEqual([false, false, false, false]);
    expect(showFirstWeek(defaultData)).toBe(true);
  });

  it("ticks each step from the user's own data and hides when all are done", () => {
    const d = {
      ...defaultData,
      profile: { ...defaultData.profile, firstWeek: { evoChattedAt: "2026-12-07T10:00:00Z" } },
      visionBoard: [{ id: "v", title: "Dream", createdAt: "2026-12-07T10:00:00Z" }],
      visionMilestones: [{ id: "m", title: "Step", date: "2026-12-20", done: false }],
      evoTasks: [{ id: "t", text: "Do it", category: "Notes" as const, priority: "Low" as const, due: "2026-12-07", status: "Done" as const }],
    };
    expect(firstWeekSteps(d).every((s) => s.done)).toBe(true);
    expect(showFirstWeek(d)).toBe(false);
  });

  it("stays hidden once dismissed", () => {
    expect(showFirstWeek({ ...defaultData, profile: { ...defaultData.profile, firstWeek: { dismissedAt: "2026-12-07T10:00:00Z" } } })).toBe(false);
  });
});
