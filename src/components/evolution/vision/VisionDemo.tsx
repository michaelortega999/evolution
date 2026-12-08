import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Eye, MessageCircle, MessageSquare, Send, Target, X } from "lucide-react";
import { goalFromVisionCard, linkGoal, sortBoard } from "@/lib/vision";
import { uid, type EvolutionData, type Profile } from "@/lib/evolution-data";
import {
  buildVisionDemoData, demoIdeaReply, demoReply, demoStepFrom, demoTasksFor,
  DEMO_EVO_GREETING, DEMO_IDEAS, DEMO_NAME, DEMO_STARTERS, DEMO_STEPS,
  type DemoAction, type DemoReply, type DemoStep,
} from "@/lib/vision-demo";
import { SEQUENCE_HEART } from "@/components/evolution/sequence/navigation";
import { GoalsWorkspace } from "@/components/evolution/GoalsWorkspace";
import { EmbeddedModule } from "@/components/evolution/ModuleLayout";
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

const STEP_ICON = { evo: MessageSquare, vision: Eye, goals: Target } as const;
const STEP_INTRO: Record<DemoStep, string> = {
  evo: DEMO_EVO_GREETING,
  vision: "This is User 1's Vision board. A new dream lands at the top. Ask me about any part of the page, or tap \"Turn my newest dream into a goal\".",
  goals: "This is the Goals step. Each linked dream has a goal and a few small tasks. Tick a task off to try it. Nothing here is saved.",
};
const GOAL_STARTERS = ["How do goals and tasks connect?", "Is this my real data?", "How do I get my own?"] as const;

/** Public, clearly-labelled demo of the real Evo -> Vision -> Goals flow, with a scripted beginner Evo guide. */
export function VisionDemo() {
  const store = useDemoStore();
  const [step, setStepState] = useState<DemoStep>("evo");
  const [tab, setTab] = useState<VisionTab>("board");
  const [chatOpen, setChatOpen] = useState(true);
  const [msgs, setMsgs] = useState<Msg[]>(() => [{ id: "greet", role: "evo", text: STEP_INTRO.evo }]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [newCard, setNewCard] = useState<string | null>(null);
  const [newGoal, setNewGoal] = useState<string | null>(null);
  const visited = useRef(new Set<DemoStep>(["evo"]));
  const logRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  // Scroll only the chat log, never the page.
  useEffect(() => { const el = logRef.current; if (el) el.scrollTop = el.scrollHeight; }, [msgs, typing]);
  useEffect(() => { document.title = "Evolution OS demo — Evo, Vision, Goals"; }, []);
  // The server always renders Step 1; a shared ?step= link switches after hydration.
  useEffect(() => {
    const first = demoStepFrom(new URLSearchParams(window.location.search).get("step"));
    if (first === "evo") return;
    visited.current = new Set([first]);
    setStepState(first);
    setMsgs([{ id: "greet", role: "evo", text: STEP_INTRO[first] }]);
  }, []);

  const setStep = (next: DemoStep) => {
    setStepState(next);
    const q = new URLSearchParams(window.location.search);
    q.set("section", "demo");
    q.set("step", next);
    window.history.replaceState(window.history.state, "", `/?${q.toString()}`);
    if (!visited.current.has(next)) {
      visited.current.add(next);
      setMsgs((m) => [...m, { id: uid(), role: "evo", text: STEP_INTRO[next] }]);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const makeGoal = () => {
    const prev = store.data;
    const board = sortBoard(prev.visionBoard);
    const card = board.find((c) => c.id === newCard) ?? board.find((c) => !c.goalIds?.length) ?? board[0];
    if (!card) return;
    const goalId = `demo-goal-${uid()}`;
    const tasks = demoTasksFor(card, new Date(), `demo-task-${uid()}`);
    store.mutate((p) => ({
      goals: [goalFromVisionCard(card, goalId), ...p.goals],
      evoTasks: [...tasks, ...p.evoTasks],
      visionBoard: p.visionBoard.map((c) => (c.id === card.id ? { ...linkGoal(c, goalId), taskIds: [...tasks.map((t) => t.id), ...(c.taskIds ?? [])] } : c)),
    }));
    setNewGoal(goalId);
    setStep("goals");
  };

  const run = (a: DemoAction | undefined) => {
    if (!a) return;
    if (a.kind === "add-card") {
      const id = `demo-${uid()}`;
      store.mutate((prev) => ({
        visionBoard: [
          { id, title: a.title, size: "small", order: 0, createdAt: new Date().toISOString() },
          ...sortBoard(prev.visionBoard).map((v, i) => ({ ...v, order: i + 1 })),
        ],
      }));
      setNewCard(id);
      setTab("board");
      return;
    }
    if (a.kind === "make-goal") return makeGoal();
    if (step !== "vision") setStep("vision");
    setTab(a.tab);
    // Desktop shows every section; bring the one Evo is talking about into view.
    if (window.matchMedia("(min-width: 1024px)").matches)
      requestAnimationFrame(() => document.getElementById(`vision-${a.tab}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const reply = (q: string): DemoReply => {
    if (step === "evo") {
      const r = demoIdeaReply(q);
      return r.action ? r : demoReply(q, store.data).text.includes("only know a few") ? r : demoReply(q, store.data);
    }
    return demoReply(q, store.data);
  };

  const ask = (text: string) => {
    const q = text.trim();
    if (!q || typing) return;
    setMsgs((m) => [...m, { id: uid(), role: "you", text: q }]);
    setInput("");
    setTyping(true);
    timer.current = setTimeout(() => {
      const r = reply(q);
      setMsgs((m) => [...m, { id: uid(), role: "evo", text: r.text }]);
      setTyping(false);
      run(r.action);
    }, 550);
  };

  const asked = useMemo(() => new Set(msgs.filter((m) => m.role === "you").map((m) => m.text)), [msgs]);
  const pool: readonly string[] = step === "evo" ? (newCard ? [] : DEMO_IDEAS) : step === "goals" ? GOAL_STARTERS : DEMO_STARTERS;
  const starters = pool.filter((s) => !asked.has(s));
  const stepIndex = DEMO_STEPS.findIndex((s) => s.id === step);
  const meta = DEMO_STEPS[stepIndex];
  const next = DEMO_STEPS[stepIndex + 1];

  const chat = (
    <aside
      aria-label="Evo demo guide"
      data-open={chatOpen}
      className={`vision-demo-chat hud-card flex min-h-0 flex-col p-0${step === "evo" ? " vision-demo-chat--main" : ""}`}
    >
      <header className="flex items-center gap-3 border-b px-4 py-3" style={{ borderColor: "var(--card-line)" }}>
        <div className="evo-core evo-core--small evo-core--idle" aria-hidden="true"><span /><span /><span /><i /></div>
        <div className="min-w-0 flex-1">
          <h2 className="hud-label text-sm text-primary">Evo</h2>
          <p className="text-[11px] text-amber-300">Demo guide · pre-written answers, not live AI</p>
        </div>
        {step !== "evo" && (
          <button type="button" className="rounded-md p-1.5 text-muted-foreground hover:text-foreground lg:hidden" aria-label="Hide Evo" onClick={() => setChatOpen(false)}>
            <X className="h-4 w-4" />
          </button>
        )}
      </header>
      <div ref={logRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3" aria-live="polite">
        {msgs.map((m) => (
          <div key={m.id} className={`vision-demo-msg vision-demo-msg--${m.role}`}>{m.text}</div>
        ))}
        {typing && <div className="vision-demo-msg vision-demo-msg--evo vision-demo-typing" aria-label="Evo is typing"><span /><span /><span /></div>}
      </div>
      {step === "evo" && newCard && !typing && (
        <div className="border-t px-4 py-3" style={{ borderColor: "var(--card-line)" }}>
          <button type="button" className="vision-demo-next w-full" onClick={() => setStep("vision")}>
            See it on the Vision board <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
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
          placeholder={step === "evo" ? "Try: I want to learn to cook" : step === "vision" ? "Try: turn my newest dream into a goal" : "Ask about goals and tasks"}
          maxLength={200}
          className="h-10 min-w-0 flex-1 rounded-md border border-border bg-background/60 px-3 text-sm"
        />
        <button type="submit" disabled={typing || !input.trim()} aria-label="Send" className="vision-demo-send">
          <Send className="h-4 w-4" />
        </button>
      </form>
    </aside>
  );

  return (
    <div className="vision-demo min-h-screen p-4 md:p-6 pb-28 lg:pb-6" data-step={step}>
      <div role="note" className="vision-demo-ribbon mx-auto mb-4 flex max-w-[1600px] flex-wrap items-center gap-x-4 gap-y-2 rounded-md border px-4 py-2.5 text-sm">
        <span className="vision-demo-badge">Demo</span>
        <span className="min-w-0 flex-[1_1_240px]">Sample data for a fictional user, {DEMO_NAME}. Nothing is saved, and refreshing resets the page.</span>
        <span className="flex flex-wrap gap-3">
          <a href="/evolution-promo/index.html#system" className="text-muted-foreground hover:text-foreground">Back to overview</a>
          <a href="/?section=access" className="vision-demo-cta">Get Evolution OS</a>
        </span>
      </div>

      <nav aria-label="Demo steps" className="vision-demo-steps mx-auto mb-2 max-w-[1600px]">
        {DEMO_STEPS.map((s, i) => {
          const Icon = STEP_ICON[s.id];
          return (
            <button key={s.id} type="button" aria-current={s.id === step ? "step" : undefined} data-done={i < stepIndex} onClick={() => setStep(s.id)}>
              <span className="vision-demo-steps__node" aria-hidden="true">{i < stepIndex ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}</span>
              <span className="min-w-0 text-left">
                <small>Step {i + 1}</small>
                <b>{s.label}</b>
              </span>
            </button>
          );
        })}
      </nav>
      <p className="vision-demo-heart mx-auto mb-4 max-w-[1600px]">{SEQUENCE_HEART}</p>

      <div className={`mx-auto grid max-w-[1600px] grid-cols-1 gap-6 ${step === "evo" ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]" : "lg:grid-cols-[minmax(0,1fr)_360px]"}`}>
        <main className="flex min-w-0 flex-col gap-6">
          <div className="hud-card flex flex-wrap items-center gap-4 p-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border-2" style={{ borderColor: "var(--card-line)", background: "var(--evo-card-texture)", boxShadow: "var(--evo-glow)" }}>
              {(() => { const Icon = STEP_ICON[step]; return <Icon className="h-5 w-5" style={{ color: "var(--evo-primary)" }} />; })()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-3">
                <span className="hud-label text-xs text-muted-foreground">0{stepIndex + 1}</span>
                <h1 className="hud-label hud-glow text-lg text-primary sm:text-2xl">{meta.title}</h1>
              </div>
              <p className="mt-1 text-sm tracking-wide text-muted-foreground">{meta.purpose}</p>
            </div>
          </div>

          {step === "evo" && <EvoStepNotes />}
          {step === "vision" && <VisionTerminal demo={store} tab={tab} onTabChange={setTab} />}
          {step === "goals" && (
            <>
              <LinkedGoals data={store.data} highlight={newGoal} onToggle={(id) => store.mutate((p) => ({
                evoTasks: p.evoTasks.map((t) => (t.id === id ? { ...t, status: t.status === "Done" ? "Not Started" : "Done" } : t)),
              }))} />
              <div className="vision-demo-goals flex flex-col gap-6"><EmbeddedModule.Provider value={true}><GoalsWorkspace store={store} demo /></EmbeddedModule.Provider></div>
            </>
          )}

          <div className={`flex flex-wrap items-center justify-between gap-3${step === "evo" ? " hidden lg:flex" : ""}`}>
            {stepIndex > 0 ? (
              <button type="button" className="vision-demo-chip" onClick={() => setStep(DEMO_STEPS[stepIndex - 1].id)}>Back to {DEMO_STEPS[stepIndex - 1].label}</button>
            ) : <span />}
            {next ? (
              <button type="button" className="vision-demo-next" onClick={() => (step === "vision" ? makeGoal() : setStep(next.id))}>
                {step === "vision" ? "Turn my newest dream into a goal" : `Next: ${next.label}`} <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <a href="/?section=access" className="vision-demo-next">Get Evolution OS <ArrowRight className="h-4 w-4" /></a>
            )}
          </div>
        </main>

        {chat}
      </div>

      {!chatOpen && step !== "evo" && (
        <button type="button" className="vision-demo-fab lg:hidden" onClick={() => setChatOpen(true)}>
          <MessageCircle className="h-4 w-4" /> Ask Evo <span className="vision-demo-badge">Demo</span>
        </button>
      )}
    </div>
  );
}

/** What Step 1 does, in plain words. */
function EvoStepNotes() {
  return (
    <div className="hud-card hidden p-5 text-sm leading-relaxed text-muted-foreground lg:block">
      <h2 className="hud-label mb-3 text-xs text-primary">How it works</h2>
      <ol className="vision-demo-howto">
        <li><b>Say it.</b> Tell Evo one thing you want, in your own words.</li>
        <li><b>See it.</b> Evo puts it on your Vision board as a dream.</li>
        <li><b>Do it.</b> The dream becomes a goal with small tasks.</li>
      </ol>
      <p className="mt-4 text-xs">In your own workspace, Evo is a live assistant. Here, answers are pre-written so you can try it safely.</p>
    </div>
  );
}

/** Dreams that have a linked goal, with the tasks linked to the same card. */
function LinkedGoals({ data, highlight, onToggle }: { data: EvolutionData; highlight: string | null; onToggle: (taskId: string) => void }) {
  const rows = sortBoard(data.visionBoard)
    .map((card) => ({ card, goal: data.goals.find((g) => g.id === card.goalIds?.[0]), tasks: (card.taskIds ?? []).map((id) => data.evoTasks.find((t) => t.id === id)).filter((t) => !!t) }))
    .filter((r) => r.goal)
    .sort((a, b) => Number(b.goal!.id === highlight) - Number(a.goal!.id === highlight));
  return (
    <section className="hud-card p-5" aria-label="Dreams turned into goals">
      <h2 className="hud-label mb-1 text-xs text-primary">From dream to tasks</h2>
      <p className="mb-4 text-xs text-muted-foreground">Each goal below is linked to a Vision card. Tick a task to try it.</p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {rows.map(({ card, goal, tasks }) => {
          const done = tasks.filter((t) => t.status === "Done").length;
          return (
            <article key={card.id} className="vision-demo-linked" data-new={goal!.id === highlight}>
              <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Vision card · {card.focusArea ?? "Personal"}</p>
              <h3 className="mt-1 text-base text-foreground">{goal!.title}</h3>
              <p className="mt-1 text-xs text-muted-foreground">Goal{goal!.deadline ? ` · due ${goal!.deadline}` : ""} · {done} of {tasks.length} tasks done</p>
              <ul className="mt-3 space-y-2">
                {tasks.map((t) => (
                  <li key={t.id}>
                    <label className="flex cursor-pointer items-start gap-2 text-sm">
                      <input type="checkbox" className="mt-1" checked={t.status === "Done"} onChange={() => onToggle(t.id)} />
                      <span className={t.status === "Done" ? "text-muted-foreground line-through" : ""}>{t.text}<small className="ml-2 text-[11px] text-muted-foreground">due {t.due}</small></span>
                    </label>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
    </section>
  );
}
