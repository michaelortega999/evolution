import { describe, expect, it } from "vitest";
import { buildVisionDemoData, DEMO_STARTERS, demoReply } from "./vision-demo";

const data = buildVisionDemoData(new Date(2026, 11, 7));

describe("vision demo", () => {
  it("builds fictional data with future targets relative to today", () => {
    expect(data.profile.name).toBe("Alex Rivera");
    expect(data.visionBoard).toHaveLength(6);
    expect(data.visionBoard.every((v) => (v.targetDate ?? "") > "2026-12-07")).toBe(true);
    expect(data.visionBoard.some((v) => v.imagePath)).toBe(false);
    expect(data.goals).toEqual([]);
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
});
