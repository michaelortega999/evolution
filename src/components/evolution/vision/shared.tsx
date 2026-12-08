import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useCloudStatus, useEvolutionData, type VisionFocus } from "@/lib/evolution-data";
import { signedVisionUrl } from "@/lib/vision-images";
import { daysUntil } from "@/lib/vision";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export type Store = ReturnType<typeof useEvolutionData>;
export const VisionCtx = createContext<(Store & { userId: string | null; demo?: boolean }) | null>(null);
export const useVision = () => useContext(VisionCtx)!;

export const field = "h-9 w-full min-w-0 rounded-md border border-border bg-background/60 px-2 text-sm";

/** Focus labels and the existing app page each one opens. */
export const FOCUS: { key: VisionFocus; to: string; search?: Record<string, string> }[] = [
  { key: "Fitness", to: "/fitness" },
  { key: "Nutrition", to: "/nutrition" },
  { key: "Wealth", to: "/wealth" },
  { key: "Investing", to: "/investing" },
  { key: "Business", to: "/business" },
  { key: "Travel", to: "/hobby", search: { section: "travel" } },
  { key: "Journal", to: "/journal" },
  { key: "Personal Goals", to: "/goals" },
  { key: "Trading", to: "/investing" },
  { key: "Hobby", to: "/hobby" },
];

export function useUserId() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setId(data.session?.user.id ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setId(s?.user.id ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);
  return id;
}

/** Short-lived signed link for an owner-scoped path; never stored. */
export function useSignedImage(path: string | undefined, userId: string | null) {
  const [state, setState] = useState<{ src: string | null; failed: boolean }>({ src: null, failed: false });
  useEffect(() => {
    let alive = true;
    setState({ src: null, failed: false });
    if (path) signedVisionUrl(path, userId).then((u) => alive && setState({ src: u, failed: !u }));
    return () => { alive = false; };
  }, [path, userId]);
  return state;
}

export function dayLabel(iso: string | undefined, now = new Date()) {
  const n = daysUntil(iso, now);
  if (n === null) return "No date";
  if (n === 0) return "Today";
  return n > 0 ? `${n}d left` : `${-n}d ago`;
}

export function FocusSelect({ value, onChange, label }: { value?: VisionFocus; onChange: (v?: VisionFocus) => void; label: string }) {
  return (
    <select aria-label={label} className={field} value={value ?? ""} onChange={(e) => onChange((e.target.value || undefined) as VisionFocus | undefined)}>
      <option value="">No focus area</option>
      {FOCUS.map((f) => <option key={f.key} value={f.key}>{f.key}</option>)}
    </select>
  );
}

/** Vision-only registry of AutoText fields with an edit still waiting to save. */
const pendingFields = new Set<symbol>();
const pendingListeners = new Set<() => void>();
function setPending(id: symbol, on: boolean) {
  const had = pendingFields.has(id);
  if (on) pendingFields.add(id); else pendingFields.delete(id);
  if (had !== on) pendingListeners.forEach((l) => l());
}
function usePendingCount() {
  const [n, setN] = useState(pendingFields.size);
  useEffect(() => { const l = () => setN(pendingFields.size); pendingListeners.add(l); l(); return () => { pendingListeners.delete(l); }; }, []);
  return n;
}

/** Text field with local state that saves after a short pause and on blur. */
export function AutoText({ value, onSave, label, placeholder, multiline, className = "" }: {
  value?: string; onSave: (v: string) => void; label: string; placeholder?: string; multiline?: boolean; className?: string;
}) {
  const [v, setV] = useState(value ?? "");
  const last = useRef(value ?? "");
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pid = useRef(Symbol("autotext"));
  useEffect(() => { if ((value ?? "") !== last.current) { last.current = value ?? ""; setV(value ?? ""); } }, [value]);
  const commit = (next: string) => { if (t.current) clearTimeout(t.current); t.current = null; setPending(pid.current, false); if (next !== last.current) { last.current = next; onSave(next); } };
  const change = (next: string) => { setV(next); if (t.current) clearTimeout(t.current); setPending(pid.current, true); t.current = setTimeout(() => commit(next), 600); };
  useEffect(() => { const id = pid.current; return () => { if (t.current) clearTimeout(t.current); setPending(id, false); }; }, []);
  const common = { "aria-label": label, placeholder, value: v, onBlur: () => commit(v) };
  return multiline
    ? <Textarea {...common} className={`min-h-16 text-sm ${className}`} onChange={(e) => change(e.target.value)} />
    : <Input {...common} className={`h-9 text-sm ${className}`} onChange={(e) => change(e.target.value)} />;
}

export function SaveStatus() {
  const demo = useContext(VisionCtx)?.demo;
  if (demo) return <span role="status" className="text-[11px] text-amber-300">Demo · sample data · nothing is saved</span>;
  return <AccountSaveStatus />;
}

function AccountSaveStatus() {
  const cloud = useCloudStatus();
  const pending = usePendingCount();
  // After a field commits, keep "Saving…" until the cloud reports a fresh outcome (synced, error, …).
  const [settling, setSettling] = useState(false);
  const prevPending = useRef(pending);
  useEffect(() => {
    if (prevPending.current > 0 && pending === 0) setSettling(true);
    prevPending.current = pending;
  }, [pending]);
  useEffect(() => {
    if (!settling) return;
    const onStatus = (e: Event) => { if ((e as CustomEvent).detail !== "saving") setSettling(false); };
    window.addEventListener("evolution:cloud-status", onStatus);
    return () => window.removeEventListener("evolution:cloud-status", onStatus);
  }, [settling]);
  const s = (pending > 0 || settling) && cloud !== "error" ? "saving" : cloud;
  const text = s === "saving" ? "Saving…" : s === "synced" ? "Saved to your account" : s === "error" ? "Couldn't reach your account · saved on this device, will retry" : s === "loading" ? "Loading…" : "Saved on this device";
  return <span role="status" className={`text-[11px] ${s === "error" ? "text-destructive" : "text-muted-foreground"}`}>{text}</span>;
}

/** Link to the real record's page, or a note when it was removed. */
export function RecordLink({ kind, id }: { kind: "goal" | "task" | "event"; id?: string }) {
  const { data, demo } = useVision();
  if (!id) return null;
  const rec = kind === "goal" ? data.goals.find((g) => g.id === id)
    : kind === "task" ? data.evoTasks.find((t) => t.id === id)
    : data.calendar.find((e) => e.id === id);
  const label = kind === "goal" ? "Goal" : kind === "task" ? "Task" : "Event";
  if (!rec) return <span className="text-[11px] text-muted-foreground">{label} link removed</span>;
  const name = "title" in rec ? rec.title : (rec as { text: string }).text;
  const to = kind === "goal" ? "/goals" : kind === "task" ? "/notes" : "/calendar";
  if (demo) return <span className="text-[11px] text-primary">{label}: {name}</span>;
  return <Link to={to} className="text-[11px] text-primary hover:underline">{label}: {name}</Link>;
}

export function RecordSelect({ kind, value, onChange, label }: { kind: "goal" | "task" | "event"; value?: string; onChange: (v?: string) => void; label: string }) {
  const { data } = useVision();
  const opts = kind === "goal" ? data.goals.map((g) => [g.id, g.title])
    : kind === "task" ? data.evoTasks.map((t) => [t.id, t.text])
    : [...data.calendar].sort((a, b) => a.date.localeCompare(b.date)).map((e) => [e.id, `${e.date} · ${e.title}`]);
  const none = kind === "goal" ? "No goal" : kind === "task" ? "No task" : "No event";
  return (
    <select aria-label={label} className={field} value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)}>
      <option value="">{none}</option>
      {value && !opts.some(([id]) => id === value) && <option value={value}>(removed)</option>}
      {opts.map(([id, t]) => <option key={id} value={id}>{t}</option>)}
    </select>
  );
}

export function Card({ title, children, className = "", actions, id }: { title: string; children: React.ReactNode; className?: string; actions?: React.ReactNode; id?: string }) {
  return (
    <section id={id} aria-label={title} className={`hud-card relative min-w-0 p-4 ${className}`}>
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h2 className="hud-label truncate text-xs text-primary">{title}</h2>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
      {children}
    </section>
  );
}
