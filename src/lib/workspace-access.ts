import { isFinanceOwner } from "./finance-core";

/** Paid workspace access rules (pure, tested in workspace-access.test.ts). */
export type AccessRow = { status: string } | null | undefined;

/**
 * The owner always has access. Everyone else needs an active workspace_access row.
 * Fails closed: if the lookup errored, only the owner gets in.
 */
export function hasPaidAccess(userId: string | null | undefined, row: AccessRow, lookupFailed = false): boolean {
  if (!userId) return false;
  if (isFinanceOwner(userId)) return true;
  if (lookupFailed) return false;
  return row?.status === "active";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Owner tool input: an account ID (Stripe client_reference_id) or an email address. */
export function parseAccountRef(raw: string): { kind: "id"; value: string } | { kind: "email"; value: string } | null {
  const v = raw.trim();
  if (UUID.test(v)) return { kind: "id", value: v.toLowerCase() };
  if (EMAIL.test(v) && v.length <= 254) return { kind: "email", value: v.toLowerCase() };
  return null;
}

export const NO_ACCESS_MESSAGE = "Evo is part of the Evolution OS workspace. Your access turns on once your purchase is confirmed.";
