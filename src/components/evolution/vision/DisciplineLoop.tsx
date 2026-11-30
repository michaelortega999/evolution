import { uid, type VisionLoopEntry, type VisionLoopStep } from "@/lib/evolution-data";
import { AutoText, Card, useVision } from "./shared";

const STEPS: { key: VisionLoopStep; label: string; fields: { key: keyof VisionLoopEntry; label: string; ph: string }[] }[] = [
  { key: "plan", label: "Plan", fields: [
    { key: "action", label: "Action", ph: "One small action" },
    { key: "intention", label: "When, where, how", ph: "When I…, at…, I will…" },
  ] },
  { key: "execute", label: "Execute", fields: [{ key: "action", label: "What I did", ph: "What actually happened" }] },
  { key: "review", label: "Review", fields: [
    { key: "worked", label: "What worked", ph: "Something that helped" },
    { key: "setback", label: "Setback", ph: "Anything that got in the way (that's normal)" },
  ] },
  { key: "improve", label: "Improve", fields: [
    { key: "lesson", label: "Lesson", ph: "What I learned" },
    { key: "nextImprovement", label: "Next improvement", ph: "One adjustment for next time" },
  ] },
];

export function DisciplineLoop() {
  const { data, mutate } = useVision();
  const save = (step: VisionLoopStep, p: Partial<VisionLoopEntry>) =>
    mutate((prev) => {
      const cur = prev.visionLoop.find((e) => e.step === step);
      return { visionLoop: cur ? prev.visionLoop.map((e) => (e.id === cur.id ? { ...e, ...p } : e)) : [...prev.visionLoop, { id: uid(), step, ...p }] };
    });
  return (
    <Card title="Discipline loop">
      <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((s, i) => {
          const e = data.visionLoop.find((x) => x.step === s.key);
          return (
            <li key={s.key} className="flex min-w-0 flex-col gap-1 rounded-md border border-border/60 p-2">
              <div className="text-xs text-primary">{i + 1}. {s.label}{i < 3 ? " →" : " ↺"}</div>
              {s.fields.map((f) => (
                <AutoText key={f.key} multiline label={`${s.label}: ${f.label}`} placeholder={f.ph} value={e?.[f.key] as string | undefined} onSave={(v) => save(s.key, { [f.key]: v || undefined })} />
              ))}
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-[10px] text-muted-foreground">A loop, not a scorecard. Restart anytime.</p>
    </Card>
  );
}
