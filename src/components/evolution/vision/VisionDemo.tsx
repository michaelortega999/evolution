import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Eye, MessageCircle, Send, X } from "lucide-react";
import { sortBoard } from "@/lib/vision";
import { uid, type EvolutionData, type Profile } from "@/lib/evolution-data";
import { buildVisionDemoData, DEMO_GREETING, DEMO_NAME, DEMO_STARTERS, demoReply, type DemoAction } from "@/lib/vision-demo";
import { VisionTerminal, type VisionTab } from "./VisionTerminal";
import type { Store } from "./shared";

type Msg = { id: string; role: "evo" | "you"; text: string };

/** In-memory store with the same shape as useEvolutionData; it never writes anywhere. */
function useDemoStore(): Store {
  const [data, setData] = useState<EvolutionData>(() => buildVisionDemoData());
  const ref = useRef(data);
  ref.current = data;
  const mutate = useCallback((patch: Partial<EvolutionData> | ((prev: EvolutionData) => Partial<EvolutionData>)) => {
    const prev = ref.current;
    const next = { ...prev, ...(typeof patch === "function" ? patch(prev) : patch) };
    ref.current = next;
    setData(next);
  }, []);
  const updateProfile = useCallback((p: Partial<Profile>) => mutate((prev) => ({ profile: { ...prev.profile, ...p } })), [mutate]);
  const reset = useCallback(() => { const fresh = buildVisionDemoData(); ref.current = fresh; setData(fresh); }, []);
  return { data, mutate, updateProfile, reset };
}

/** Public, clearly-labelled demo of the real Vision workspace with a scripted beginner Evo guide. */
export function VisionDemo() {
  const store = useDemoStore();
  const [tab, setTab] = useState<VisionTab>("board");
  const [chatOpen, setChatOpen] = useState(true);
  const [msgs, setMsgs] = useState<Msg[]>([{ id: "greet", role: "evo", text: DEMO_GREETING }]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  // Scroll only the chat log, never the page.
  useEffect(() => { const el = logRef.current; if (el) el.scrollTop = el.scrollHeight; }, [msgs, typing]);
  useEffect(() => { document.title = "Vision demo — Evolution OS"; }, []);

  const run = (a: DemoAction | undefined) => {
    if (!a) return;
    if (a.kind === "add-card") {
      store.mutate((prev) => ({
        visionBoard: [
          { id: `demo-${uid()}`, title: a.title, size: "small", order: 0, createdAt: new Date().toISOString() },
          ...sortBoard(prev.visionBoard).map((v, i) => ({ ...v, order: i + 1 })),
        ],
      }));
      setTab("board");
    } else setTab(a.tab);
    // Desktop shows every section; bring the one Evo is talking about into view.
    if (window.matchMedia("(min-width: 1024px)").matches) {
      const id = a.kind === "add-card" ? "board" : a.tab;
      requestAnimationFrame(() => document.getElementById(`vision-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  };

  const ask = (text: string) => {
    const q = text.trim();
    if (!q || typing) return;
    setMsgs((m) => [...m, { id: uid(), role: "you", text: q }]);
    setInput("");
    setTyping(true);
    timer.current = setTimeout(() => {
      const r = demoReply(q, store.data);
      setMsgs((m) => [...m, { id: uid(), role: "evo", text: r.text }]);
      setTyping(false);
      run(r.action);
    }, 550);
  };

  const asked = useMemo(() => new Set(msgs.filter((m) => m.role === "you").map((m) => m.text)), [msgs]);
  const starters = DEMO_STARTERS.filter((s) => !asked.has(s));

  return (
    <div className="vision-demo min-h-screen p-4 md:p-6 pb-28 lg:pb-6">
      <div role="note" className="vision-demo-ribbon mx-auto mb-4 flex max-w-[1600px] flex-wrap items-center gap-x-4 gap-y-2 rounded-md border px-4 py-2.5 text-sm">
        <span className="vision-demo-badge">Demo</span>
        <span className="min-w-0 flex-[1_1_240px]">Sample data for a fictional user, {DEMO_NAME}. Nothing is saved, and refreshing resets the page.</span>
        <span className="flex flex-wrap gap-3">
          <a href="/evolution-promo/index.html#system" className="text-muted-foreground hover:text-foreground">Back to overview</a>
          <a href="/?section=access" className="vision-demo-cta">Get Evolution OS</a>
        </span>
      </div>

      <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <main className="flex min-w-0 flex-col gap-6">
          <div className="hud-card flex flex-wrap items-center gap-4 p-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border-2" style={{ borderColor: "var(--card-line)", background: "var(--evo-card-texture)", boxShadow: "var(--evo-glow)" }}>
              <Eye className="h-5 w-5" style={{ color: "var(--evo-primary)" }} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-3">
                <span className="hud-label text-xs text-muted-foreground">09</span>
                <h1 className="hud-label hud-glow text-2xl text-primary">Vision Terminal</h1>
              </div>
              <p className="mt-1 text-sm tracking-wide text-muted-foreground">Board · timelines · milestones · reflections</p>
            </div>
          </div>
          <VisionTerminal demo={store} tab={tab} onTabChange={setTab} />
        </main>

        <aside
          aria-label="Evo demo guide"
          data-open={chatOpen}
          className="vision-demo-chat hud-card flex min-h-0 flex-col p-0"
        >
          <header className="flex items-center gap-3 border-b px-4 py-3" style={{ borderColor: "var(--card-line)" }}>
            <div className="evo-core evo-core--small evo-core--idle" aria-hidden="true"><span /><span /><span /><i /></div>
            <div className="min-w-0 flex-1">
              <h2 className="hud-label text-sm text-primary">Evo</h2>
              <p className="text-[11px] text-amber-300">Demo guide · pre-written answers, not live AI</p>
            </div>
            <button type="button" className="rounded-md p-1.5 text-muted-foreground hover:text-foreground lg:hidden" aria-label="Hide Evo" onClick={() => setChatOpen(false)}>
              <X className="h-4 w-4" />
            </button>
          </header>
          <div ref={logRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3" aria-live="polite">
            {msgs.map((m) => (
              <div key={m.id} className={`vision-demo-msg vision-demo-msg--${m.role}`}>{m.text}</div>
            ))}
            {typing && <div className="vision-demo-msg vision-demo-msg--evo vision-demo-typing" aria-label="Evo is typing"><span /><span /><span /></div>}
          </div>
          {starters.length > 0 && (
            <div className="flex flex-wrap gap-2 border-t px-4 py-3" style={{ borderColor: "var(--card-line)" }}>
              {starters.map((s) => (
                <button key={s} type="button" disabled={typing} onClick={() => ask(s)} className="vision-demo-chip">{s}</button>
              ))}
            </div>
          )}
          <form className="flex gap-2 border-t p-3" style={{ borderColor: "var(--card-line)" }} onSubmit={(e) => { e.preventDefault(); ask(input); }}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-label="Ask Evo a question"
              placeholder="Try: add learn guitar"
              maxLength={200}
              className="h-10 min-w-0 flex-1 rounded-md border border-border bg-background/60 px-3 text-sm"
            />
            <button type="submit" disabled={typing || !input.trim()} aria-label="Send" className="vision-demo-send">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </aside>
      </div>

      {!chatOpen && (
        <button type="button" className="vision-demo-fab lg:hidden" onClick={() => setChatOpen(true)}>
          <MessageCircle className="h-4 w-4" /> Ask Evo <span className="vision-demo-badge">Demo</span>
        </button>
      )}
    </div>
  );
}
