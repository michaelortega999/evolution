import { describe, expect, it } from "vitest";
import { horizontalDirection, sequenceIndex, WheelIntent } from "./navigation";

describe("sequence route compatibility", () => {
  it("keeps the exact order and direct links", () => {
    expect(sequenceIndex("/", "?section=evo&c=conversation")).toBe(0);
    expect(sequenceIndex("/vision", "")).toBe(1);
    expect(sequenceIndex("/goals", "?section=planner")).toBe(2);
  });
  it("leaves dashboard, auth, promo, planner and workflow routes alone", () => {
    for (const [path, q] of [["/", ""], ["/auth", ""], ["/", "?section=access"], ["/vision", "?section=account"], ["/", "?section=evo&view=planner"], ["/", "?section=evo&view=workflow"], ["/", "?section=evo&tool=calendar"]]) expect(sequenceIndex(path,q)).toBeNull();
  });
});
describe("deliberate horizontal navigation", () => {
  it("rejects vertical, diagonal and short touch movement", () => {
    expect(horizontalDirection(15, 0, 85)).toBe(0);
    expect(horizontalDirection(100, 90, 85)).toBe(0);
    expect(horizontalDirection(20, 150, 85)).toBe(0);
    expect(horizontalDirection(100, 20, 85)).toBe(1);
    expect(horizontalDirection(-100, 20, 85)).toBe(-1);
  });
  it("requires accumulated intent and ignores wheel momentum after navigation", () => {
    const w = new WheelIntent();
    expect(w.feed(40, 0, 0)).toBe(0);
    expect(w.feed(40, 0, 30)).toBe(0);
    expect(w.feed(40, 0, 60)).toBe(1);
    expect(w.feed(140, 0, 90)).toBe(0);
    expect(w.feed(-140, 0, 120)).toBe(0);
    expect(w.feed(-110, 0, 500)).toBe(-1);
  });
  it("resets accumulated movement on vertical scrolling or reversal", () => {
    const w = new WheelIntent();
    w.feed(70, 0, 0);
    w.feed(10, 90, 20);
    expect(w.feed(50, 0, 40)).toBe(0);
    expect(w.feed(-60, 0, 60)).toBe(0);
    expect(w.feed(-45, 0, 80)).toBe(-1);
  });
});
