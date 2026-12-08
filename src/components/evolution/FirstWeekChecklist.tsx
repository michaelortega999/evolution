import { Check, X } from "lucide-react";
import { useEvolutionData } from "@/lib/evolution-data";
import { firstWeekSteps, showFirstWeek } from "@/lib/first-week";
import { SEQUENCE_HEART } from "@/components/evolution/sequence/navigation";

/** Four small first steps through Evo -> Vision -> Goals. Disappears when all are done, or when hidden. */
export function FirstWeekChecklist() {
  const { data, updateProfile } = useEvolutionData();
  if (!showFirstWeek(data)) return null;
  const steps = firstWeekSteps(data);
  const done = steps.filter((s) => s.done).length;
  const hide = () => updateProfile({ firstWeek: { ...data.profile.firstWeek, dismissedAt: new Date().toISOString() } });
  return (
    <section className="first-week hud-card p-4 md:p-5" aria-label="Your first week">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="hud-label text-sm text-primary">Your first week · {done} of {steps.length}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{SEQUENCE_HEART}</p>
        </div>
        <button type="button" onClick={hide} className="rounded-md p-1.5 text-muted-foreground hover:text-foreground" aria-label="Hide first-week checklist" title="Hide checklist">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="first-week__bar" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} aria-label="First-week progress">
        <span style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      <ol className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.id}>
            <a href={s.href} className="first-week__step" data-done={s.done} aria-label={`${s.label}${s.done ? " (done)" : ""}`}>
              <span className="first-week__node" aria-hidden="true">{s.done ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
              <span className="min-w-0">
                <b>{s.label}</b>
                <small>{s.done ? "Done" : s.hint}</small>
              </span>
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}
