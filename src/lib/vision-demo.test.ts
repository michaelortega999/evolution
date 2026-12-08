import { describe, expect, it } from "vitest";
import { buildVisionDemoData, demoIdeaReply, demoStepFrom, demoTasksFor, DEMO_IDEAS, DEMO_STARTERS, demoReply } from "./vision-demo";

const data = buildVisionDemoData(new Date(2026, 11, 7));

describe("vision demo", () => {
  it("builds fictional data with future targets relative to today", () => {
    expect(data.profile.name).toBe("Alex Rivera");
    expect(data.visionBoard).toHaveLength(6);
    expect(data.visionBoard.every((v) => (v.targetDate ?? "") > "2026-12-07")).toBe(true);
    expect(data.visionBoard.some((v) => v.imagePath)).toBe(false);
    // Two cards already link to a goal and their scripted tasks.
    const linked = data.visionBoard.filter((v) => v.goalIds?.length);
    expect(linked).toHaveLength(2);
    for (const c of linked) {
      expect(data.goals.some((g) => g.id === c.goalIds![0] && g.deadline === c.targetDate)).toBe(true);
      expect(c.taskIds).toHaveLength(3);
      expect(c.taskIds!.every((t) => data.evoTasks.some((e) => e.id === t))).toBe(true);
    }
  });

  it("answers every starter without falling back", () => {
    for (const s of DEMO_STARTERS) expect(demoReply(s, data).text).not.toMatch(/only know a few/);
  });

  it("adds a card from a typed request, with a default title", () => {
    expect(demoReply("add learn guitar", data).action).toEqual({ kind: "add-card", title: "learn guitar" });
    expect(demoReply("Add a dream to my board", data).action).toEqual({ kind: "add-card", title: "Learn to surf" });
    expect(demoReply("address change", data).action?.kind).not.toBe("add-card");
  });

  it("routes topics to the right Vision section and says it is a demo", () => {
    expect(demoReply("How do milestones work?", data).action).toEqual({ kind: "show", tab: "milestones" });
    expect(demoReply("Is this my real data?", data).text).toMatch(/sample data/);
    expect(demoReply("what's the weather in this city", data).text).toMatch(/only know a few/);
  });

  it("turns an idea into a card, and a card into three dated tasks", () => {
    for (const i of DEMO_IDEAS) expect(demoIdeaReply(i).action?.kind).toBe("add-card");
    expect(demoIdeaReply("I want to learn to cook.").action).toEqual({ kind: "add-card", title: "Learn to cook" });
    expect(demoIdeaReply("hello").action).toBeUndefined();
    const tasks = demoTasksFor({ title: "Learn guitar", focusArea: "Hobby" }, new Date(2026, 11, 7), "t");
    expect(tasks.map((t) => t.due)).toEqual(["2026-12-07", "2026-12-09", "2026-12-12"]);
    expect(tasks.every((t) => t.category === "Hobby" && t.status === "Not Started")).toBe(true);
    expect(demoReply("Turn my newest dream into a goal", data).action).toEqual({ kind: "make-goal" });
  });

  it("reads the step from the URL, defaulting to Evo", () => {
    expect(demoStepFrom("goals")).toBe("goals");
    expect(demoStepFrom("vision")).toBe("vision");
    expect(demoStepFrom(null)).toBe("evo");
    expect(demoStepFrom("nope")).toBe("evo");
  });
});
