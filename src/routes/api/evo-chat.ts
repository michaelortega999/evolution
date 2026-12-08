import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Body = z.object({
  conversationId: z.string().uuid().optional(),
  temporary: z.boolean().default(false),
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(8000) })).max(40).optional(),
  modules: z.array(z.string()).max(20).default([]),
  today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
const MODEL = "openai/gpt-6-astra" as const;
const MAX_BODY_CHARS = 400_000; // 40 messages x 8,000 characters, plus room for the rest of the body

const json = (status: number, error: string, code?: string) => Response.json({ error, code }, { status, headers: { "Cache-Control": "no-store" } });

export const Route = createFileRoute("/api/evo-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
        if (!token) return json(401, "Please sign in again.");
        const { createClient } = await import("@supabase/supabase-js");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const core = await import("@/lib/evo-core");
        const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
          global: { headers: { Authorization: `Bearer ${token}` } },
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: claims, error: authErr } = await sb.auth.getClaims(token);
        const userId = claims?.claims?.sub;
        if (authErr || !userId) return json(401, "Please sign in again.");
        // Evo is part of the paid workspace: no credits per message, but an active purchase (or the owner) is required.
        const { hasPaidAccess, NO_ACCESS_MESSAGE } = await import("@/lib/workspace-access");
        const access = await sb.from("workspace_access").select("status").eq("user_id", userId).maybeSingle();
        if (!hasPaidAccess(userId, access.data, !!access.error)) return json(403, NO_ACCESS_MESSAGE, "no_access");
        let body: z.infer<typeof Body>;
        try {
          // Cap the raw body before parsing so oversized requests are rejected cheaply.
          const raw = await request.text();
          if (raw.length > MAX_BODY_CHARS) return json(413, "That message is too long.");
          body = Body.parse(JSON.parse(raw));
        } catch { return json(400, "That request couldn't be read."); }

        const { data: settings } = await supabaseAdmin.from("evo_admin_settings").select("*").eq("id", 1).maybeSingle();
        if (!settings?.ai_enabled) return json(503, "Evo's AI isn't switched on yet. The owner needs to enable it.", "setup_required");

        // Fair-use and spending limits (server-side).
        const now = new Date();
        const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
        const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
        const [mine, month] = await Promise.all([
          supabaseAdmin.from("evo_usage").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", dayStart),
          supabaseAdmin.from("evo_usage").select("input_tokens,output_tokens,created_at").gte("created_at", monthStart).limit(50000),
        ]);
        const rows = month.data || [];
        const tok = (r: { input_tokens: number; output_tokens: number }) => r.input_tokens + r.output_tokens;
        const monthTok = rows.reduce((n, r) => n + tok(r), 0);
        const dayTok = rows.filter((r) => r.created_at >= dayStart).reduce((n, r) => n + tok(r), 0);
        const limit = core.limitReason({ per_user_daily_requests: settings.per_user_daily_requests, daily_token_limit: Number(settings.daily_token_limit), monthly_token_limit: Number(settings.monthly_token_limit) }, mine.count ?? 0, dayTok, monthTok);
        if (limit) return json(429, limit, "limit");

        // History: saved conversations are re-read under the caller's RLS; temporary chats send it inline,
        // and those browser-sent turns are all passed on as user messages (see safeClientHistory).
        let history: { role: "user" | "assistant"; content: string }[] = [];
        if (!body.temporary) {
          if (!body.conversationId) return json(400, "Missing conversation.");
          const { data: conv } = await sb.from("evo_conversations").select("id").eq("id", body.conversationId).maybeSingle();
          if (!conv) return json(404, "Conversation not found.");
          const { data: msgs, error } = await sb.from("evo_messages").select("role,content").eq("conversation_id", body.conversationId).order("created_at", { ascending: false }).limit(30);
          if (error) return json(500, "Couldn't load this conversation.");
          history = (msgs || []).reverse() as typeof history;
        } else history = core.safeClientHistory(body.messages || []);
        if (!history.length || history[history.length - 1].role !== "user") return json(409, "Nothing new to answer.", "duplicate");

        const [{ data: prefs }, { data: mems }, { data: ud }] = await Promise.all([
          sb.from("evo_preferences").select("preferred_name,response_length,style,memory_enabled").maybeSingle(),
          body.temporary ? Promise.resolve({ data: [] as { content: string }[] }) : sb.from("evo_memories").select("content").eq("enabled", true).limit(30),
          sb.from("user_data").select("data").eq("user_id", userId).maybeSingle(),
        ]);
        const p = prefs ?? { preferred_name: null, response_length: "balanced", style: "calm", memory_enabled: true };
        const memories = p.memory_enabled ? (mems || []).map((m) => m.content) : [];
        const context = core.buildContext(ud?.data, core.cleanModules(body.modules), core.trustedToday(body.today));
        const instructions = core.systemPrompt(p, memories, context, core.trustedToday(body.today));

        const { streamResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
        const started = Date.now();
        const log = (status: string, inT = 0, outT = 0, code?: string) =>
          supabaseAdmin.from("evo_usage").insert({ user_id: userId, model: MODEL, input_tokens: inT, output_tokens: outT, latency_ms: Date.now() - started, status, error_code: code ?? null });
        let stream: Awaited<ReturnType<typeof streamResponse<typeof MODEL>>>;
        try {
          stream = await streamResponse({
            model: MODEL,
            instructions,
            input: history.map((m) => ({ role: m.role, content: m.content })),
            max_output_tokens: settings.max_output_tokens,
          });
        } catch (e) {
          const code = e instanceof GatewayError ? String(e.code) : "unknown";
          console.error("[evo] start failed", code);
          await log("error", 0, 0, code);
          return json(502, "Evo couldn't respond right now. Please try again.", code);
        }
        const enc = new TextEncoder();
        const save = !body.temporary;
        const convId = body.conversationId;
        const out = new ReadableStream<Uint8Array>({
          async start(ctrl) {
            let full = "";
            let inT = 0, outT = 0, ok = false;
            try {
              for await (const ev of stream) {
                if (ev.type === "response.output_text.delta") { full += ev.delta; ctrl.enqueue(enc.encode(JSON.stringify({ t: ev.delta }) + "\n")); }
                else if (ev.type === "response.completed") { ok = true; inT = ev.response.usage?.input_tokens ?? 0; outT = ev.response.usage?.output_tokens ?? 0; }
              }
              let savedId: string | null = null;
              if (ok && save && full.trim()) {
                const { data: row, error } = await sb.from("evo_messages").insert({ conversation_id: convId!, user_id: userId, role: "assistant", content: full }).select("id").single();
                if (error) { ctrl.enqueue(enc.encode(JSON.stringify({ error: "The reply couldn't be saved." }) + "\n")); }
                else { savedId = row.id; await sb.from("evo_conversations").update({ updated_at: new Date().toISOString() }).eq("id", convId!); }
              }
              ctrl.enqueue(enc.encode(JSON.stringify({ done: true, savedId, incomplete: !ok }) + "\n"));
              await log(ok ? "ok" : "incomplete", inT, outT);
            } catch (e) {
              const code = e instanceof GatewayError ? String(e.code) : "stream";
              console.error("[evo] stream failed", code);
              ctrl.enqueue(enc.encode(JSON.stringify({ error: "Evo's reply was interrupted. You can regenerate it." }) + "\n"));
              await log("error", inT, outT, code);
            } finally { ctrl.close(); }
          },
        });
        return new Response(out, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
      },
    },
  },
});
