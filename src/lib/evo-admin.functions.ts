import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isFinanceOwner } from "./finance-core";

/** Owner-only usage overview. Aggregates only; never message contents. */
export const getEvoAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!isFinanceOwner(context.userId)) return { access: "denied" as const };
    const since = new Date(Date.now() - 30 * 864e5).toISOString();
    const [{ data: s }, { data: u, error }] = await Promise.all([
      context.supabase.from("evo_admin_settings").select("*").eq("id", 1).maybeSingle(),
      context.supabase.from("evo_usage").select("user_id,model,input_tokens,output_tokens,latency_ms,status,created_at").gte("created_at", since).limit(20000),
    ]);
    const rows = u || [];
    const ok = rows.filter((r) => r.status === "ok");
    return {
      access: "owner" as const,
      error: error ? "Usage couldn't be loaded." : null,
      settings: s,
      requests: rows.length,
      errors: rows.length - ok.length,
      activeUsers: new Set(rows.map((r) => r.user_id)).size,
      inputTokens: rows.reduce((n, r) => n + r.input_tokens, 0),
      outputTokens: rows.reduce((n, r) => n + r.output_tokens, 0),
      avgLatencyMs: ok.length ? Math.round(ok.reduce((n, r) => n + r.latency_ms, 0) / ok.length) : 0,
    };
  });
