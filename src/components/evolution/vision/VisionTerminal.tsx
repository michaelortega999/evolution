import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/evolution/ModuleLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { localISO } from "@/lib/utils";
import {
  uid,
  useEvolutionData,
  type GoalCategory,
  type VisionBoardItem,
  type VisionTimeline,
} from "@/lib/evolution-data";
import {
  daysUntil,
  milestoneProgress,
  nextMilestone,
  resolveLinks,
  timelineElapsed,
  timelineMilestones,
  visionSummary,
} from "@/lib/vision";
import { checkVisionImage, deleteVisionImage, signedVisionUrl, uploadVisionImage } from "@/lib/vision-images";

const AREAS: GoalCategory[] = ["Wealth", "Fitness", "Trading", "Business", "Nutrition", "Hobby"];
const field = "h-10 rounded-md border border-border bg-background/60 px-3 text-sm";

function useUserId() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setId(data.session?.user.id ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setId(s?.user.id ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);
  return id;
}

function dayLabel(n: number | null) {
  if (n === null) return "No valid date";
  if (n === 0) return "Today";
  if (n > 0) return `${n} day${n === 1 ? "" : "s"} left`;
  return `${-n} day${n === -1 ? "" : "s"} ago`;
}

function AreaSelect({ value, onChange, label }: { value?: GoalCategory; onChange: (v?: GoalCategory) => void; label: string }) {
  return (
    <select aria-label={label} className={field} value={value ?? ""} onChange={(e) => onChange((e.target.value || undefined) as GoalCategory | undefined)}>
      <option value="">No focus area</option>
      {AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
    </select>
  );
}

type Store = ReturnType<typeof useEvolutionData>;
const VisionCtx = createContext<Store | null>(null);
const useVision = () => useContext(VisionCtx)!;

export function VisionTerminal() {
  const store = useEvolutionData();
  const { data } = store;
  const userId = useUserId();
  const now = new Date();
  const today = localISO(now);
  const summary = visionSummary(data);
  const upcoming = nextMilestone(data.visionMilestones, now);

  return (
    <VisionCtx.Provider value={store}>
    <div className="flex flex-col gap-6">
      <section className="hud-card p-5" aria-label="Vision overview">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            ["Board items", summary.boardItems],
            ["Timelines", summary.timelines],
            ["Milestones done", summary.milestonesTotal ? `${summary.milestonesDone}/${summary.milestonesTotal}` : "—"],
            ["Reflections", summary.reflections],
          ].map(([k, v]) => (
            <div key={k as string} className="min-w-0">
              <div className="hud-label text-[10px] text-muted-foreground">{k}</div>
              <div className="text-2xl text-primary hud-glow">{v}</div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          {summary.empty
            ? "Your vision is empty. Add a board item, a timeline or a reflection to start."
            : upcoming
              ? `Next milestone: ${upcoming.title} · ${dayLabel(daysUntil(upcoming.date, now))}`
              : "No upcoming milestones."}
        </p>
      </section>

      <BoardPanel userId={userId} />
      <TimelinesPanel today={today} now={now} />
      <ReflectionsPanel today={today} />
    </div>
    </VisionCtx.Provider>
  );
}

  // ---------------- Board ----------------
  function BoardPanel({ userId }: { userId: string | null }) {
    const { data, mutate } = useVision();
    const [title, setTitle] = useState("");
    const [note, setNote] = useState("");
    const [area, setArea] = useState<GoalCategory | undefined>();
    const [goalId, setGoalId] = useState("");
    const [file, setFile] = useState<File | null>(null);
    const [busy, setBusy] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);

    const add = async () => {
      const t = title.trim();
      if (!t) return toast.error("Give the board item a title.");
      const id = uid();
      let imagePath: string | undefined;
      setBusy(true);
      try {
        if (file) {
          if (!userId) throw new Error("Sign in to add pictures.");
          imagePath = await uploadVisionImage(userId, id, file);
        }
        const item: VisionBoardItem = {
          id, title: t, note: note.trim() || undefined, focusArea: area, imagePath,
          goalIds: goalId ? [goalId] : undefined, createdAt: new Date().toISOString(),
        };
        mutate((p) => ({ visionBoard: [item, ...p.visionBoard] }));
        setTitle(""); setNote(""); setArea(undefined); setGoalId(""); setFile(null);
        if (fileRef.current) fileRef.current.value = "";
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Could not add the item.");
      } finally {
        setBusy(false);
      }
    };

    const remove = (item: VisionBoardItem) => {
      mutate((p) => ({
        visionBoard: p.visionBoard.filter((x) => x.id !== item.id),
        visionReflections: p.visionReflections.map((r) => (r.boardItemId === item.id ? { ...r, boardItemId: undefined } : r)),
      }));
      deleteVisionImage(item.imagePath, userId).catch(() => undefined);
    };

    return (
      <Panel title="Vision board">
        <form className="grid gap-3 md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <Input aria-label="Board item title" placeholder="What do you see yourself achieving?" value={title} onChange={(e) => setTitle(e.target.value)} />
          <AreaSelect label="Board item focus area" value={area} onChange={setArea} />
          <Textarea aria-label="Board item note" placeholder="Why it matters (optional)" value={note} onChange={(e) => setNote(e.target.value)} className="md:col-span-2" />
          <select aria-label="Link a goal" className={field} value={goalId} onChange={(e) => setGoalId(e.target.value)}>
            <option value="">No linked goal</option>
            {data.goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
          <div className="flex min-w-0 items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              aria-label="Board picture"
              disabled={!userId}
              className="min-w-0 flex-1 text-xs text-muted-foreground file:mr-2 file:rounded file:border file:border-border file:bg-transparent file:px-2 file:py-1 file:text-primary"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                const problem = f ? checkVisionImage(f) : null;
                if (problem) { toast.error(problem); e.target.value = ""; setFile(null); return; }
                setFile(f);
              }}
            />
          </div>
          {!userId && <p className="text-xs text-muted-foreground md:col-span-2">Sign in to add pictures. Text items are saved on this device.</p>}
          <Button type="submit" disabled={busy} className="md:col-span-2 md:justify-self-start">
            <Plus className="h-4 w-4" /> {busy ? "Saving…" : "Add to board"}
          </Button>
        </form>

        {data.visionBoard.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">No board items yet.</p>
        ) : (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.visionBoard.map((item) => <BoardCard key={item.id} item={item} userId={userId} onRemove={() => remove(item)} />)}
          </ul>
        )}
      </Panel>
    );
  }

  function BoardCard({ item, userId, onRemove }: { item: VisionBoardItem; userId: string | null; onRemove: () => void }) {
    const { data } = useVision();
    const [src, setSrc] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
      let alive = true;
      setSrc(null); setFailed(false);
      if (item.imagePath) signedVisionUrl(item.imagePath, userId).then((u) => { if (alive) { setSrc(u); setFailed(!u); } });
      return () => { alive = false; };
    }, [item.imagePath, userId]);
    const links = resolveLinks(item.goalIds, data.goals);
    return (
      <li className="hud-card overflow-hidden">
        {item.imagePath && (
          <div className="aspect-[4/3] w-full bg-background/60">
            {src ? <img src={src} alt={item.title} className="h-full w-full object-cover" loading="lazy" />
              : <div className="flex h-full items-center justify-center text-xs text-muted-foreground">{failed ? "Picture unavailable" : "Loading picture…"}</div>}
          </div>
        )}
        <div className="p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
            <h3 className="min-w-0 break-words text-base text-foreground">{item.title}</h3>
            <Button type="button" variant="ghost" size="icon" aria-label={`Delete ${item.title}`} onClick={onRemove}><Trash2 className="h-4 w-4" /></Button>
          </div>
          {item.focusArea && <div className="hud-label mt-1 text-[10px] text-primary">{item.focusArea}</div>}
          {item.note && <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{item.note}</p>}
          {links.found.map((g) => (
            <Link key={g.id} to="/goals" className="mt-2 block text-xs text-primary underline-offset-2 hover:underline">
              Goal: {g.title} · {g.target ? Math.round((g.current / g.target) * 100) : 0}%
            </Link>
          ))}
          {links.missing > 0 && <p className="mt-2 text-xs text-muted-foreground">Linked goal removed</p>}
        </div>
      </li>
    );
  }

  // ---------------- Timelines + milestones ----------------
  function TimelinesPanel({ today, now }: { today: string; now: Date }) {
    const { data, mutate } = useVision();
    const [title, setTitle] = useState("");
    const [start, setStart] = useState(today);
    const [target, setTarget] = useState("");
    const [area, setArea] = useState<GoalCategory | undefined>();

    const add = () => {
      const t = title.trim();
      if (!t || !target) return toast.error("Add a title and a target date.");
      if (target < start) return toast.error("The target date must be on or after the start date.");
      const tl: VisionTimeline = { id: uid(), title: t, startDate: start, targetDate: target, focusArea: area, createdAt: new Date().toISOString() };
      mutate((p) => ({ visionTimelines: [...p.visionTimelines, tl] }));
      setTitle(""); setTarget(""); setArea(undefined); setStart(today);
    };

    return (
      <Panel title="Timelines & milestones">
        <form className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <Input aria-label="Timeline title" placeholder="Timeline title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Input aria-label="Start date" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          <Input aria-label="Target date" type="date" value={target} onChange={(e) => setTarget(e.target.value)} />
          <AreaSelect label="Timeline focus area" value={area} onChange={setArea} />
          <Button type="submit"><Plus className="h-4 w-4" /> Add timeline</Button>
        </form>
        {data.visionTimelines.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">No timelines yet.</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-4">
            {data.visionTimelines.map((tl) => <TimelineCard key={tl.id} tl={tl} now={now} today={today} />)}
          </ul>
        )}
      </Panel>
    );
  }

  function TimelineCard({ tl, now, today }: { tl: VisionTimeline; now: Date; today: string }) {
    const { data, mutate } = useVision();
    const [mTitle, setMTitle] = useState("");
    const [mDate, setMDate] = useState(today);
    const [eventId, setEventId] = useState("");
    const elapsed = timelineElapsed(tl, now);
    const prog = milestoneProgress(data.visionMilestones, tl.id);
    const ms = timelineMilestones(data.visionMilestones, tl.id);
    const events = useMemo(() => [...data.calendar].sort((a, b) => a.date.localeCompare(b.date)), [data.calendar]);
    const evById = new Map(data.calendar.map((e) => [e.id, e]));

    const addMs = () => {
      const t = mTitle.trim();
      if (!t || !mDate) return toast.error("Add a milestone title and date.");
      mutate((p) => ({ visionMilestones: [...p.visionMilestones, { id: uid(), timelineId: tl.id, title: t, date: mDate, done: false, calendarEventId: eventId || undefined }] }));
      setMTitle(""); setEventId("");
    };
    const removeTl = () => mutate((p) => ({
      visionTimelines: p.visionTimelines.filter((x) => x.id !== tl.id),
      visionMilestones: p.visionMilestones.filter((m) => m.timelineId !== tl.id),
    }));

    return (
      <li className="hud-card p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
          <div className="min-w-0">
            <h3 className="break-words text-base text-foreground">{tl.title}</h3>
            <p className="text-xs text-muted-foreground">
              {tl.startDate} → {tl.targetDate} · {dayLabel(daysUntil(tl.targetDate, now))}{tl.focusArea ? ` · ${tl.focusArea}` : ""}
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label={`Delete timeline ${tl.title}`} onClick={removeTl}><Trash2 className="h-4 w-4" /></Button>
        </div>
        {elapsed !== null && (
          <div className="mt-3">
            <div className="h-1.5 w-full overflow-hidden rounded bg-border/60" role="progressbar" aria-label="Time elapsed" aria-valuenow={Math.round(elapsed * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full bg-primary" style={{ width: `${elapsed * 100}%` }} />
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
              <span>{Math.round(elapsed * 100)}% of time elapsed</span>
              <span>{prog.ratio === null ? "No milestones" : `${prog.done}/${prog.total} milestones`}</span>
            </div>
          </div>
        )}
        <ul className="mt-3 flex flex-col gap-2">
          {ms.map((m) => {
            const ev = m.calendarEventId ? evById.get(m.calendarEventId) : undefined;
            return (
              <li key={m.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 text-sm">
                <Button type="button" variant="outline" size="icon" className="h-7 w-7" aria-label={m.done ? `Mark ${m.title} not done` : `Mark ${m.title} done`}
                  onClick={() => mutate((p) => ({ visionMilestones: p.visionMilestones.map((x) => (x.id === m.id ? { ...x, done: !x.done } : x)) }))}>
                  {m.done && <Check className="h-3.5 w-3.5" />}
                </Button>
                <div className="min-w-0">
                  <span className={m.done ? "text-muted-foreground line-through" : "text-foreground"}>{m.title}</span>
                  <span className="ml-2 text-xs text-muted-foreground">{m.date} · {dayLabel(daysUntil(m.date, now))}</span>
                  {m.calendarEventId && (ev
                    ? <Link to="/calendar" className="ml-2 text-xs text-primary hover:underline">Event: {ev.title}</Link>
                    : <span className="ml-2 text-xs text-muted-foreground">Linked event removed</span>)}
                </div>
                <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label={`Delete milestone ${m.title}`}
                  onClick={() => mutate((p) => ({ visionMilestones: p.visionMilestones.filter((x) => x.id !== m.id) }))}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </li>
            );
          })}
        </ul>
        <form className="mt-3 grid gap-2 md:grid-cols-[2fr_1fr_1.5fr_auto]" onSubmit={(e) => { e.preventDefault(); addMs(); }}>
          <Input aria-label={`Milestone title for ${tl.title}`} placeholder="New milestone" value={mTitle} onChange={(e) => setMTitle(e.target.value)} />
          <Input aria-label={`Milestone date for ${tl.title}`} type="date" value={mDate} onChange={(e) => setMDate(e.target.value)} />
          <select aria-label={`Link a calendar event for ${tl.title}`} className={field} value={eventId} onChange={(e) => setEventId(e.target.value)}>
            <option value="">No calendar event</option>
            {events.map((e) => <option key={e.id} value={e.id}>{e.date} · {e.title}</option>)}
          </select>
          <Button type="submit" variant="outline"><Plus className="h-4 w-4" /> Milestone</Button>
        </form>
      </li>
    );
  }

  // ---------------- Reflections ----------------
  function ReflectionsPanel({ today }: { today: string }) {
    const { data, mutate } = useVision();
    const [text, setText] = useState("");
    const [area, setArea] = useState<GoalCategory | undefined>();
    const add = () => {
      const t = text.trim();
      if (!t) return toast.error("Write a reflection first.");
      mutate((p) => ({ visionReflections: [{ id: uid(), date: localISO(), text: t, focusArea: area }, ...p.visionReflections] }));
      setText(""); setArea(undefined);
    };
    return (
      <Panel title="Reflections">
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <Textarea aria-label="Reflection" placeholder={`Reflection for ${today}`} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="flex flex-wrap gap-3">
            <AreaSelect label="Reflection focus area" value={area} onChange={setArea} />
            <Button type="submit"><Plus className="h-4 w-4" /> Save reflection</Button>
          </div>
        </form>
        {data.visionReflections.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">No reflections yet.</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {data.visionReflections.map((r) => (
              <li key={r.id} className="hud-card grid grid-cols-[minmax(0,1fr)_auto] gap-2 p-4">
                <div className="min-w-0">
                  <div className="text-xs text-muted-foreground">{r.date}{r.focusArea ? ` · ${r.focusArea}` : ""}</div>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground">{r.text}</p>
                </div>
                <Button type="button" variant="ghost" size="icon" aria-label="Delete reflection"
                  onClick={() => mutate((p) => ({ visionReflections: p.visionReflections.filter((x) => x.id !== r.id) }))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    );
  }
