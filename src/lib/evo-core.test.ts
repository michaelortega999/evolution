import { describe, it, expect } from "vitest";
import { buildContext, parseActions, limitReason, cleanModules } from "./evo-core";

describe("evo-core", () => {
  const data = { goals: [{ title: "Run 5k", current: 1, target: 5, deadline: "2027-01-01", completed: false }], journalEntries: [{ date: "2026-12-01", title: "x", text: "private" }] };
  it("only reads opted-in modules", () => {
    const c = buildContext(data, ["goals"], "2026-12-02");
    expect(c).toContain("Run 5k");
    expect(c).not.toContain("private");
    expect(buildContext(data, [], "2026-12-02")).toBe("");
  });
  it("drops unknown module keys", () => expect(cleanModules(["goals", "bank", 3])).toEqual(["goals"]));
  it("parses only valid actions", () => {
    const r = parseActions('Hi\n```evo-action\n{"type":"task","title":"A","due":"2026-12-03"}\n```\n```evo-action\n{"type":"trade","title":"buy"}\n```');
    expect(r.actions).toEqual([{ type: "task", title: "A", due: "2026-12-03" }]);
    expect(r.text).toBe("Hi");
  });
  it("enforces per-user and global limits", () => {
    const l = { per_user_daily_requests: 2, daily_token_limit: 100, monthly_token_limit: 1000 };
    expect(limitReason(l, 1, 0, 0)).toBeNull();
    expect(limitReason(l, 2, 0, 0)).toMatch(/fair-use/);
    expect(limitReason(l, 0, 100, 0)).toMatch(/paused/);
    expect(limitReason(l, 0, 0, 1000)).toMatch(/paused/);
  });
});
