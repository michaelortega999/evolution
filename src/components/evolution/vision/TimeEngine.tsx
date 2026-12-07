import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { periodCompletion, periodStats, upcomingMilestones, type VisionPeriod } from "@/lib/vision";
import { Card, FOCUS, dayLabel, useVision } from "./shared";

const PERIODS: { key: VisionPeriod; label: string }[] = [
  { key: "week", label: "Week" }, { key: "month", label: "Month" }, { key: "quarter", label: "Quarter" }, { key: "year", label: "Year" },
];

export function TimeEngine() {
  const { data } = useVision();
  const [now, setNow] = useState<Date | null>(null);
  const [period, setPeriod] = useState<VisionPeriod>("month");
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!now) return <Card title="Time engine"><p className="text-sm text-muted-foreground">Reading your clock…</p></Card>;
  const st = periodStats(period, now);
  const done = periodCompletion(data.visionMilestones, period, now);
  const next = upcomingMilestones(data.visionMilestones, now, 3);
  return (
    <Card title="Time engine">
      <div className="text-2xl tabular-nums text-primary hud-glow" aria-live="off">
        {now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
      </div>
      <div className="text-xs text-muted-foreground">{now.toLocaleDateString([], { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</div>
      <div role="group" aria-label="Time period" className="mt-3 grid grid-cols-4 gap-1">
        {PERIODS.map((p) => (
          <button key={p.key} type="button" aria-pressed={period === p.key} onClick={() => setPeriod(p.key)}
            className={`rounded border px-1 py-1 text-[11px] ${period === p.key ? "border-primary text-primary" : "border-border text-muted-foreground"}`}>
            {p.label}
          </button>
        ))}
      </div>
      <div className="mt-3">
        <div className="flex justify-between text-[11px] text-muted-foreground">
          <span>Time elapsed</span><span>{Math.round(st.elapsed * 100)}% · {st.daysRemaining} days remaining</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded bg-border/60" role="progressbar" aria-label="Time elapsed in period" aria-valuenow={Math.round(st.elapsed * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-primary/70" style={{ width: `${st.elapsed * 100}%` }} />
        </div>
        <div className="mt-2 text-[11px] text-muted-foreground">
          Milestones completed this {period}: {done.total ? `${done.done} of ${done.total}` : "none scheduled"}
        </div>
      </div>
      <div className="mt-3 border-t border-border/60 pt-2">
        <div className="hud-label text-[10px] text-muted-foreground">Next milestones</div>
        {next.length === 0 ? <p className="text-[11px] text-muted-foreground">No upcoming milestones.</p> : (
          <ul className="mt-1 space-y-1">
            {next.map((m) => (
              <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-xs">
                <span className="truncate">{m.title}</span><span className="text-primary">{dayLabel(m.date, now)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

export function FocusAreas() {
  const { data } = useVision();
  const count = (k: string) =>
    data.visionBoard.filter((x) => x.focusArea === k).length +
    data.visionMonths.filter((x) => x.focusArea === k).length +
    data.visionMilestones.filter((x) => x.focusArea === k).length;
  const main = FOCUS.filter((f) => f.key !== "Trading" && f.key !== "Hobby");
  return (
    <Card title="Focus areas">
      <ul className="grid grid-cols-2 gap-1">
        {main.map((f) => (
          <li key={f.key}>
            <Link to={f.to} search={f.search as never} className="flex items-center justify-between rounded border border-border/60 px-2 py-1 text-xs hover:border-primary">
              <span className="truncate">{f.key}</span>
              <span className={`text-[10px] tabular-nums ${count(f.key) ? "text-primary" : "text-muted-foreground/60"}`}>{count(f.key)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[10px] text-muted-foreground">Numbers are vision items you've tagged with each area.</p>
    </Card>
  );
}
