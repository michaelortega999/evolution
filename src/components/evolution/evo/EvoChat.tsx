import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useEvolutionData, useCloudStatus, uid } from "@/lib/evolution-data";
import { localISO } from "@/lib/utils";
import { EVO_MODULES, scheduleConflict, parseActions, type EvoAction, type EvoModuleKey } from "@/lib/evo-core";
import { getEvoAdmin } from "@/lib/evo-admin.functions";
import { Archive, Check, Copy, Pencil, PanelLeft, PanelRight, Pin, Plus, RotateCcw, Search, Send, Square, Trash2 } from "lucide-react";

type Conv = { id: string; title: string; category: string | null; pinned: boolean; archived: boolean; updated_at: string };
type Msg = { id: string; role: "user" | "assistant"; content: string };
type Mem = { id: string; content: string; enabled: boolean };
type Prefs = { preferred_name: string | null; response_length: string; style: string; memory_enabled: boolean; context_modules: string[] };
const CATEGORIES = ["", "Goals", "Fitness", "Nutrition", "Wealth", "Investing", "Business", "Travel", "Journal", "Personal"];
const STARTERS = ["Plan my day", "Review my progress", "Clear my thoughts", "Work on my goals"];
const DEFAULT_PREFS: Prefs = { preferred_name: null, response_length: "balanced", style: "calm", memory_enabled: true, context_modules: [] };

function Core({ state, small }: { state: "idle" | "processing" | "responding"; small: boolean }) {
  return (
    <div className={`evo-core evo-core--${state} ${small ? "evo-core--small" : ""}`} aria-hidden="true">
      <span /><span /><span /><i />
    </div>
  );
}

export function EvoChat({ visible: isVisible = true }: { visible?: boolean }) {
  const [convs, setConvs] = useState<Conv[]>([]);
  const [activeId, setActiveId] = useState<string | null>(() => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("c")));
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<"idle" | "processing" | "responding">("idle");
  const [error, setError] = useState("");
  const [setup, setSetup] = useState(false);
  const [temporary, setTemporary] = useState(false);
  const [sideOpen, setSideOpen] = useState(true);
  const [ctxOpen, setCtxOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [mems, setMems] = useState<Mem[]>([]);
  const [newMem, setNewMem] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const { data, mutate } = useEvolutionData();
  const cloud = useCloudStatus();

  const setUrl = (id: string | null) => {
    const p = new URLSearchParams(window.location.search);
    // A response may start a conversation while Evo is retained behind another workspace.
    if (p.get("section") !== "evo" || window.location.pathname !== "/") return;
    if (id) p.set("c", id); else p.delete("c");
    window.history.replaceState(window.history.state, "", `/?${p.toString()}`);
  };
  // Returning to a retained conversation restores its deep link without reloading it.
  useEffect(() => { if (isVisible) setUrl(activeId); }, [activeId, isVisible]);
  const loadConvs = useCallback(async () => {
    const { data: rows, error: e } = await supabase.from("evo_conversations").select("id,title,category,pinned,archived,updated_at").order("updated_at", { ascending: false }).limit(200);
    if (e) setError("Couldn't load your conversations."); else setConvs(rows);
  }, []);
  useEffect(() => {
    if (cloud === "signed-out" || cloud === "loading") return;
    void loadConvs();
    void (async () => {
      const [{ data: p }, { data: m }] = await Promise.all([
        supabase.from("evo_preferences").select("preferred_name,response_length,style,memory_enabled,context_modules").maybeSingle(),
        supabase.from("evo_memories").select("id,content,enabled").order("created_at"),
      ]);
      if (p) setPrefs(p);
      setMems(m || []);
    })();
  }, [cloud, loadConvs]);
  useEffect(() => {
    if (!activeId || temporary) { if (!temporary) setMsgs([]); return; }
    let live = true;
    void supabase.from("evo_messages").select("id,role,content").eq("conversation_id", activeId).order("created_at").then(({ data: rows, error: e }) => {
      if (!live) return;
      if (e) setError("Couldn't load this conversation."); else setMsgs((rows || []) as Msg[]);
    });
    return () => { live = false; };
  }, [activeId, temporary]);
  useEffect(() => { if (isVisible) endRef.current?.scrollIntoView({ block: "end" }); }, [msgs]);
  useEffect(() => { if (isVisible) taRef.current?.focus(); }, [activeId, status]);
  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => { if (window.innerWidth < 768) setSideOpen(false); }, []);

  const savePrefs = async (next: Prefs) => {
    setPrefs(next);
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const { error: e } = await supabase.from("evo_preferences").upsert({ user_id: u.user.id, ...next, updated_at: new Date().toISOString() });
    if (e) setError("Your preferences couldn't be saved.");
  };

  const stream = async (convId: string | null, history: Msg[]) => {
    setError(""); setStatus("processing");
    const ctrl = new AbortController(); abortRef.current = ctrl;
    const tempId = "pending-" + uid();
    try {
      const { data: s } = await supabase.auth.getSession();
      const res = await fetch("/api/evo-chat", {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.session?.access_token ?? ""}` },
        body: JSON.stringify({ conversationId: convId ?? undefined, temporary, today: localISO(), modules: prefs.context_modules, messages: temporary ? history.slice(-30).map(({ role, content }) => ({ role, content })) : undefined }),
      });
      if (!res.ok || !res.body) {
        const j = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
        if (j.code === "setup_required") setSetup(true);
        setError(j.error || "Evo couldn't respond right now.");
        return;
      }
      setSetup(false);
      setMsgs((m) => [...m, { id: tempId, role: "assistant", content: "" }]);
      const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n"); buf = lines.pop() || "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line) as { t?: string; done?: boolean; savedId?: string | null; error?: string; incomplete?: boolean };
          if (ev.t) { setStatus("responding"); setMsgs((m) => m.map((x) => (x.id === tempId ? { ...x, content: x.content + ev.t } : x))); }
          if (ev.error) setError(ev.error);
          if (ev.done) {
            if (ev.savedId) setMsgs((m) => m.map((x) => (x.id === tempId ? { ...x, id: ev.savedId! } : x)));
            if (ev.incomplete) setError("The reply may be incomplete.");
          }
        }
      }
      if (!temporary) void loadConvs();
    } catch (e) {
      if ((e as Error).name === "AbortError") setError("Stopped. The partial reply wasn't saved.");
      else setError("Connection lost. Your message is kept; you can regenerate.");
    } finally { setStatus("idle"); abortRef.current = null; }
  };

  const send = async (text: string) => {
    const t = text.trim().slice(0, 8000);
    if (!t || status !== "idle") return;
    setInput("");
    // Ticks "Chat with Evo once" on the first-week checklist (only the first time).
    if (!data.profile.firstWeek?.evoChattedAt)
      mutate((p) => ({ profile: { ...p.profile, firstWeek: { ...p.profile.firstWeek, evoChattedAt: new Date().toISOString() } } }));
    if (temporary) {
      const next = [...msgs, { id: uid(), role: "user" as const, content: t }];
      setMsgs(next); await stream(null, next); return;
    }
    let id = activeId;
    if (!id) {
      const { data: c, error: e } = await supabase.from("evo_conversations").insert({ title: t.slice(0, 60) }).select("id,title,category,pinned,archived,updated_at").single();
      if (e || !c) { setError("Couldn't start a conversation."); setInput(t); return; }
      id = c.id; setActiveId(id); setUrl(id); setConvs((x) => [c, ...x]);
    }
    const { data: row, error: e } = await supabase.from("evo_messages").insert({ conversation_id: id, role: "user", content: t }).select("id").single();
    if (e || !row) { setError("Your message couldn't be saved."); setInput(t); return; }
    const next = [...msgs, { id: row.id, role: "user" as const, content: t }];
    setMsgs(next);
    await stream(id, next);
  };

  /** Removes the given messages (from the server for saved chats), then re-asks. */
  const trimAndResend = async (keep: Msg[], drop: Msg[]) => {
    if (!temporary && activeId) {
      const ids = drop.map((m) => m.id).filter((x) => !x.startsWith("pending-"));
      if (ids.length) {
        const { error: e } = await supabase.from("evo_messages").delete().in("id", ids);
        if (e) { setError("Couldn't update this conversation."); return false; }
      }
    }
    setMsgs(keep);
    return true;
  };
  const regenerate = async () => {
    const lastUser = msgs.map((m) => m.role).lastIndexOf("user");
    if (lastUser < 0 || status !== "idle") return;
    if (await trimAndResend(msgs.slice(0, lastUser + 1), msgs.slice(lastUser + 1))) await stream(activeId, msgs.slice(0, lastUser + 1));
  };
  const editResend = async (m: Msg) => {
    const i = msgs.findIndex((x) => x.id === m.id);
    if (i < 0 || status !== "idle") return;
    if (await trimAndResend(msgs.slice(0, i), msgs.slice(i))) setInput(m.content);
    taRef.current?.focus();
  };

  const newChat = () => { abortRef.current?.abort(); setActiveId(null); setUrl(null); setMsgs([]); setError(""); };
  const patchConv = async (id: string, patch: Partial<Conv>) => {
    const { error: e } = await supabase.from("evo_conversations").update(patch).eq("id", id);
    if (e) setError("Couldn't update that conversation."); else setConvs((x) => x.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };
  const delConv = async (id: string) => {
    if (!window.confirm("Delete this conversation permanently?")) return;
    const { error: e } = await supabase.from("evo_conversations").delete().eq("id", id);
    if (e) { setError("Couldn't delete that conversation."); return; }
    setConvs((x) => x.filter((c) => c.id !== id));
    if (activeId === id) newChat();
  };

  const [applied, setApplied] = useState<Record<string, "pending" | "saved">>({});
  const apply = (key: string, a: EvoAction) => {
    if (cloud === "loading" || applied[key]) return;
    let blocked = false;
    mutate((prev) => {
      if (a.type === "event") {
        const conflict = scheduleConflict(a, prev.calendar);
        if (conflict) { blocked = true; setError(conflict); return {}; }
      }
      if (a.type === "task") return { evoTasks: [...prev.evoTasks, { id: uid(), text: a.title, category: "Notes", priority: "Medium", due: a.due, status: "Not Started" }] };
      if (a.type === "event") return { calendar: [...prev.calendar, { id: uid(), title: a.title, date: a.date, time: a.time, endTime: a.endTime }] };
      if (a.type === "note") return { notes: [...prev.notes, { id: uid(), text: a.text, done: false }] };
      return { visionMilestones: [...prev.visionMilestones, { id: uid(), title: a.title, date: a.date, done: false }] };
    });
    if (!blocked) setApplied((x) => ({ ...x, [key]: "pending" }));
  };
  useEffect(() => {
    if (cloud === "synced") setApplied((x) => Object.fromEntries(Object.entries(x).map(([k]) => [k, "saved" as const])));
  }, [cloud]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return convs.filter((c) => c.archived === showArchived && (!q || c.title.toLowerCase().includes(q) || (c.category || "").toLowerCase().includes(q))).sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [convs, query, showArchived]);
  const chatting = msgs.length > 0;
  const lastAssistant = [...msgs].reverse().find((m) => m.role === "assistant");
  void data;

  if (cloud === "signed-out") return <div className="evo-chat-empty">Sign in to talk with Evo.</div>;

  return (
    <div className="evo-chat" data-side={sideOpen} data-ctx={ctxOpen}>
      {sideOpen && (
        <aside className="evo-side" aria-label="Conversations">
          <button className="evo-btn evo-btn--primary w-full" onClick={newChat}><Plus size={14} /> New conversation</button>
          <label className="evo-search"><Search size={13} /><input aria-label="Search conversations" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
          <div className="evo-side-tabs" role="tablist">
            <button role="tab" aria-selected={!showArchived} onClick={() => setShowArchived(false)}>History</button>
            <button role="tab" aria-selected={showArchived} onClick={() => setShowArchived(true)}>Archived</button>
          </div>
          <ul className="evo-conv-list">
            {visible.length === 0 && <li className="evo-muted">{showArchived ? "No archived conversations." : "No conversations yet."}</li>}
            {visible.map((c) => (
              <li key={c.id} className="evo-conv" aria-current={c.id === activeId ? "true" : undefined}>
                {editing === c.id ? (
                  <input autoFocus aria-label="Rename conversation" defaultValue={c.title} onBlur={(e) => { setEditing(null); const t = e.target.value.trim(); if (t && t !== c.title) void patchConv(c.id, { title: t.slice(0, 80) }); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setEditing(null); }} />
                ) : (
                  <button className="evo-conv-title" onClick={() => { setTemporary(false); setActiveId(c.id); setUrl(c.id); setError(""); if (window.innerWidth < 768) setSideOpen(false); }}>
                    {c.pinned && <Pin size={11} />} <span className="truncate">{c.title}</span>
                    {c.category && <em>{c.category}</em>}
                  </button>
                )}
                <div className="evo-conv-tools">
                  <button aria-label="Rename" onClick={() => setEditing(c.id)}><Pencil size={12} /></button>
                  <button aria-label={c.pinned ? "Unpin" : "Pin"} onClick={() => patchConv(c.id, { pinned: !c.pinned })}><Pin size={12} /></button>
                  <button aria-label={c.archived ? "Restore" : "Archive"} onClick={() => patchConv(c.id, { archived: !c.archived })}><Archive size={12} /></button>
                  <button aria-label="Delete" onClick={() => delConv(c.id)}><Trash2 size={12} /></button>
                </div>
              </li>
            ))}
          </ul>
        </aside>
      )}

      <section className="evo-main" aria-label="Evo conversation">
        <header className="evo-main-head">
          <button className="evo-icon" aria-label={sideOpen ? "Hide conversations" : "Show conversations"} onClick={() => setSideOpen((v) => !v)}><PanelLeft size={16} /></button>
          <Core state={status} small />
          <strong>Evo</strong>
          {activeId && !temporary && (
            <select aria-label="Life category" className="evo-select" value={convs.find((c) => c.id === activeId)?.category || ""} onChange={(e) => patchConv(activeId, { category: e.target.value || null })}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c || "No category"}</option>)}
            </select>
          )}
          <label className="evo-temp"><input type="checkbox" checked={temporary} onChange={(e) => { setTemporary(e.target.checked); setActiveId(null); setUrl(null); setMsgs([]); }} /> Temporary chat</label>
          <button className="evo-icon ml-auto" aria-label={ctxOpen ? "Hide context" : "Show context"} onClick={() => setCtxOpen((v) => !v)}><PanelRight size={16} /></button>
        </header>

        <div className="evo-scroll" aria-live="polite">
          {!chatting ? (
            <div className="evo-welcome">
              <Core state={status} small={false} />
              <h1>What are we building today?</h1>
              {temporary && <p className="evo-muted">Temporary chat: nothing is saved and memory isn't used.</p>}
              <div className="evo-starters">
                {STARTERS.map((s) => <button key={s} className="evo-starter" disabled={status !== "idle"} onClick={() => send(s)}>{s}</button>)}
              </div>
            </div>
          ) : (
            msgs.map((m) => {
              const parsed = m.role === "assistant" ? parseActions(m.content) : null;
              return (
                <div key={m.id} className={`evo-msg evo-msg--${m.role}`}>
                  {m.role === "user" ? <p>{m.content}</p> : (
                    <div className="evo-md">{parsed!.text ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{parsed!.text}</ReactMarkdown> : <span className="evo-typing">Evo is thinking…</span>}</div>
                  )}
                  {parsed?.actions.map((a, i) => {
                    const key = `${m.id}:${i}`;
                    const st = applied[key];
                    const label = a.type === "task" ? `Task: ${a.title} (due ${a.due})` : a.type === "event" ? `Event: ${a.title}, ${a.date} ${a.time}–${a.endTime || "end time needed"}` : a.type === "note" ? `Note: ${a.text}` : `Vision milestone: ${a.title} (${a.date})`;
                    return (
                      <div key={key} className="evo-action">
                        <span>Suggested · {label}</span>
                        {st === "saved" ? <span className="evo-ok"><Check size={12} /> Saved to your account</span> : st === "pending" ? <span className="evo-muted">Saving…</span> : <button className="evo-btn" disabled={m.id.startsWith("pending-")} onClick={() => apply(key, a)}>Confirm & add</button>}
                      </div>
                    );
                  })}
                  <div className="evo-msg-tools">
                    <button aria-label="Copy" onClick={() => { void navigator.clipboard?.writeText(m.content).then(() => { setCopied(m.id); setTimeout(() => setCopied(null), 1200); }, () => setError("Copy isn't available here.")); }}>{copied === m.id ? <Check size={12} /> : <Copy size={12} />}</button>
                    {m.role === "user" && <button aria-label="Edit and resend" onClick={() => editResend(m)}><Pencil size={12} /></button>}
                    {m.role === "assistant" && m === lastAssistant && status === "idle" && <button aria-label="Regenerate" onClick={regenerate}><RotateCcw size={12} /></button>}
                  </div>
                </div>
              );
            })
          )}
          {status === "processing" && <div className="evo-msg evo-msg--assistant"><span className="evo-typing">Evo is thinking…</span></div>}
          {error && (
            <div className="evo-error" role="alert">
              {error}
              {setup && <p className="evo-muted">Evo needs its AI switched on by the account owner (Context panel › Owner controls). Nothing is charged until then.</p>}
              {!setup && msgs.length > 0 && msgs[msgs.length - 1].role === "user" && status === "idle" && <button className="evo-btn" onClick={() => stream(activeId, msgs)}>Try again</button>}
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form className="evo-composer" onSubmit={(e) => { e.preventDefault(); void send(input); }}>
          <textarea ref={taRef} aria-label="Message Evo" rows={1} placeholder="Message Evo…  (Enter to send, Shift+Enter for a new line)" value={input} maxLength={8000}
            onChange={(e) => { setInput(e.target.value); e.target.style.height = "auto"; e.target.style.height = Math.min(220, e.target.scrollHeight) + "px"; }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(input); } if (e.key === "Escape" && status !== "idle") abortRef.current?.abort(); }} />
          {status !== "idle"
            ? <button type="button" className="evo-send" aria-label="Stop" onClick={() => abortRef.current?.abort()}><Square size={15} /></button>
            : <button type="submit" className="evo-send" aria-label="Send" disabled={!input.trim()}><Send size={15} /></button>}
        </form>
        <p className="evo-free-note">Evo is included. Chatting never uses credits.</p>
      </section>

      {ctxOpen && (
        <aside className="evo-ctx" aria-label="Context and memory">
          <h2>Shared with Evo</h2>
          <p className="evo-muted">Evo only reads the areas you switch on, per request. Journal is sensitive and off unless you choose it.</p>
          {EVO_MODULES.map((m) => (
            <label key={m.key} className="evo-toggle">
              <input type="checkbox" checked={prefs.context_modules.includes(m.key)} onChange={(e) => {
                const set = new Set(prefs.context_modules);
                if (e.target.checked) set.add(m.key as EvoModuleKey); else set.delete(m.key);
                void savePrefs({ ...prefs, context_modules: [...set] });
              }} /> {m.label}{m.sensitive ? " (sensitive)" : ""}
            </label>
          ))}
          <p className="evo-muted">Wealth, Investing, Business and Travel aren't shared with Evo yet.</p>

          <h2>Preferences</h2>
          <label className="evo-field">Preferred name<input defaultValue={prefs.preferred_name || ""} maxLength={40} onBlur={(e) => void savePrefs({ ...prefs, preferred_name: e.target.value.trim() || null })} /></label>
          <label className="evo-field">Response length<select value={prefs.response_length} onChange={(e) => void savePrefs({ ...prefs, response_length: e.target.value })}><option value="brief">Brief</option><option value="balanced">Balanced</option><option value="detailed">Detailed</option></select></label>
          <label className="evo-field">Style<select value={prefs.style} onChange={(e) => void savePrefs({ ...prefs, style: e.target.value })}><option value="calm">Calm</option><option value="direct">Direct</option><option value="warm">Warm</option></select></label>

          <h2>Memory</h2>
          <label className="evo-toggle"><input type="checkbox" checked={prefs.memory_enabled} onChange={(e) => void savePrefs({ ...prefs, memory_enabled: e.target.checked })} /> Use memory</label>
          <p className="evo-muted">Memory is separate from chat history. Don't store passwords or account numbers.</p>
          <ul className="evo-mem">
            {mems.map((m) => (
              <li key={m.id}>
                <input type="checkbox" aria-label="Memory on" checked={m.enabled} onChange={async (e) => { const v = e.target.checked; const { error: er } = await supabase.from("evo_memories").update({ enabled: v }).eq("id", m.id); if (!er) setMems((x) => x.map((y) => (y.id === m.id ? { ...y, enabled: v } : y))); }} />
                <input aria-label="Memory text" defaultValue={m.content} maxLength={500} onBlur={async (e) => { const v = e.target.value.trim(); if (v && v !== m.content) { const { error: er } = await supabase.from("evo_memories").update({ content: v }).eq("id", m.id); if (er) setError("Memory couldn't be saved."); } }} />
                <button aria-label="Delete memory" onClick={async () => { const { error: er } = await supabase.from("evo_memories").delete().eq("id", m.id); if (!er) setMems((x) => x.filter((y) => y.id !== m.id)); }}><Trash2 size={12} /></button>
              </li>
            ))}
          </ul>
          <form className="evo-mem-add" onSubmit={async (e) => { e.preventDefault(); const v = newMem.trim(); if (!v) return; const { data: r, error: er } = await supabase.from("evo_memories").insert({ content: v.slice(0, 500) }).select("id,content,enabled").single(); if (er || !r) setError("Memory couldn't be saved."); else { setMems((x) => [...x, r]); setNewMem(""); } }}>
            <input aria-label="New memory" placeholder="e.g. I train mornings before work" value={newMem} onChange={(e) => setNewMem(e.target.value)} maxLength={500} />
            <button className="evo-btn" type="submit">Add</button>
          </form>
          <OwnerPanel />
        </aside>
      )}
    </div>
  );
}

function OwnerPanel() {
  const fetchAdmin = useServerFn(getEvoAdmin);
  const [d, setD] = useState<Awaited<ReturnType<typeof getEvoAdmin>> | null>(null);
  const [msg, setMsg] = useState("");
  const load = useCallback(() => { fetchAdmin().then(setD, () => setD(null)); }, [fetchAdmin]);
  useEffect(load, [load]);
  if (!d || d.access !== "owner" || !d.settings) return null;
  const s = d.settings;
  const save = async (patch: Partial<typeof s>) => {
    const { error } = await supabase.from("evo_admin_settings").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", 1);
    setMsg(error ? "Couldn't save." : "Saved."); load();
  };
  return (
    <section className="evo-owner">
      <h2>Owner controls</h2>
      <label className="evo-toggle"><input type="checkbox" checked={s.ai_enabled} onChange={(e) => { if (!e.target.checked || window.confirm("Turn on Evo's AI? Each message uses your Lovable AI balance.")) void save({ ai_enabled: e.target.checked }); }} /> AI enabled (model {s.model})</label>
      <label className="evo-field">Messages per user per day<input type="number" min={1} defaultValue={s.per_user_daily_requests} onBlur={(e) => void save({ per_user_daily_requests: Math.max(1, Number(e.target.value) || 1) })} /></label>
      <label className="evo-field">Daily token limit (all users)<input type="number" min={1000} defaultValue={s.daily_token_limit} onBlur={(e) => void save({ daily_token_limit: Math.max(1000, Number(e.target.value) || 1000) })} /></label>
      <label className="evo-field">Monthly token limit (all users)<input type="number" min={1000} defaultValue={s.monthly_token_limit} onBlur={(e) => void save({ monthly_token_limit: Math.max(1000, Number(e.target.value) || 1000) })} /></label>
      <label className="evo-field">Max reply length (tokens)<input type="number" min={200} max={4000} defaultValue={s.max_output_tokens} onBlur={(e) => void save({ max_output_tokens: Math.min(4000, Math.max(200, Number(e.target.value) || 1200)) })} /></label>
      {msg && <p className="evo-muted">{msg}</p>}
      <h2>Last 30 days</h2>
      {d.error ? <p className="evo-muted">{d.error}</p> : (
        <dl className="evo-stats">
          <dt>Requests</dt><dd>{d.requests}</dd>
          <dt>Errors</dt><dd>{d.errors}</dd>
          <dt>Active users</dt><dd>{d.activeUsers}</dd>
          <dt>Tokens in / out</dt><dd>{d.inputTokens.toLocaleString()} / {d.outputTokens.toLocaleString()}</dd>
          <dt>Avg response time</dt><dd>{d.avgLatencyMs ? `${(d.avgLatencyMs / 1000).toFixed(1)}s` : "—"}</dd>
        </dl>
      )}
      <p className="evo-muted">Token counts only; money cost and subscription revenue aren't tracked here. No conversation text is shown.</p>
    </section>
  );
}
