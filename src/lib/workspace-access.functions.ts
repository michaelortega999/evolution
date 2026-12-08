import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isFinanceOwner } from "./finance-core";
import { hasPaidAccess, parseAccountRef } from "./workspace-access";

/** The caller's own paid-access state, read under their RLS. */
export const getWorkspaceAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("workspace_access").select("status").eq("user_id", context.userId).maybeSingle();
    return { paid: hasPaidAccess(context.userId, data, !!error), owner: isFinanceOwner(context.userId) };
  });

type Listed = { userId: string; email: string | null; status: string; source: string; note: string | null; updatedAt: string };

async function findUserByEmail(email: string): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error("lookup");
    const hit = data.users.find((u) => (u.email || "").toLowerCase() === email);
    if (hit) return hit.id;
    if (data.users.length < 1000) return null;
  }
  return null;
}

/** Owner-only: list accounts with workspace access. */
export const listWorkspaceAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!isFinanceOwner(context.userId)) return { access: "denied" as const };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("workspace_access").select("user_id,status,source,note,updated_at").order("updated_at", { ascending: false }).limit(500);
    if (error) return { access: "owner" as const, error: "Access list couldn't be loaded.", rows: [] as Listed[] };
    const rows: Listed[] = await Promise.all((data || []).map(async (r) => {
      const { data: u } = await supabaseAdmin.auth.admin.getUserById(r.user_id);
      return { userId: r.user_id, email: u?.user?.email ?? null, status: r.status, source: r.source, note: r.note, updatedAt: r.updated_at };
    }));
    return { access: "owner" as const, error: null, rows };
  });

/** Owner-only: grant or revoke paid workspace access for one account (by ID or email). */
export const setWorkspaceAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ account: z.string().min(3).max(254), action: z.enum(["grant", "revoke"]), note: z.string().max(500).optional() }).parse(d))
  .handler(async ({ context, data }) => {
    if (!isFinanceOwner(context.userId)) return { ok: false as const, error: "Only the owner can change access." };
    const ref = parseAccountRef(data.account);
    if (!ref) return { ok: false as const, error: "Enter an account ID or email address." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let userId: string | null;
    try {
      userId = ref.kind === "id" ? ((await supabaseAdmin.auth.admin.getUserById(ref.value)).data?.user?.id ?? null) : await findUserByEmail(ref.value);
    } catch { return { ok: false as const, error: "Accounts couldn't be checked right now." }; }
    if (!userId) return { ok: false as const, error: "No account matches that ID or email." };
    const { error } = await supabaseAdmin.from("workspace_access").upsert(
      { user_id: userId, status: data.action === "grant" ? "active" : "revoked", source: "manual", note: data.note?.trim() || null, updated_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );
    if (error) return { ok: false as const, error: "Access couldn't be saved." };
    return { ok: true as const, userId };
  });
