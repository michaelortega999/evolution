import { describe, it, expect } from "vitest";
import { hasPaidAccess, parseAccountRef } from "./workspace-access";
import { FINANCE_OWNER_ID } from "./finance-core";

describe("workspace access", () => {
  const someone = "11111111-2222-3333-4444-555555555555";
  it("lets the owner in even without a row or when the lookup fails", () => {
    expect(hasPaidAccess(FINANCE_OWNER_ID, null)).toBe(true);
    expect(hasPaidAccess(FINANCE_OWNER_ID, null, true)).toBe(true);
  });
  it("requires an active row for everyone else", () => {
    expect(hasPaidAccess(someone, null)).toBe(false);
    expect(hasPaidAccess(someone, { status: "revoked" })).toBe(false);
    expect(hasPaidAccess(someone, { status: "active" })).toBe(true);
  });
  it("fails closed for non-owners when the lookup errors", () => {
    expect(hasPaidAccess(someone, { status: "active" }, true)).toBe(false);
    expect(hasPaidAccess(null, { status: "active" })).toBe(false);
  });
  it("parses account IDs and emails for the owner tool", () => {
    expect(parseAccountRef(` ${someone.toUpperCase()} `)).toEqual({ kind: "id", value: someone });
    expect(parseAccountRef("Buyer@Example.com")).toEqual({ kind: "email", value: "buyer@example.com" });
    expect(parseAccountRef("not an account")).toBeNull();
  });
});
