import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { uid, type VisionOutcome, type VisionOutcomeKind } from "@/lib/evolution-data";
import { AutoText, Card, useVision } from "./shared";

const KINDS: { key: VisionOutcomeKind; label: string; hint: string }[] = [
  { key: "desired", label: "Desired", hint: "What you want to happen" },
  { key: "expected", label: "Expected", hint: "What happens if nothing changes" },
  { key: "adverse", label: "Adverse", hint: "What could go wrong" },
];
const FIELDS: { key: keyof VisionOutcome; label: string }[] = [
  { key: "actions", label: "Actions" }, { key: "obstacles", label: "Obstacles" },
  { key: "consequences", label: "Consequences" }, { key: "preventive", label: "Preventive measures" },
];

export function Outcomes() {
  const { data, mutate } = useVision();
  const patch = (id: string, p: Partial<VisionOutcome>) => mutate((prev) => ({ visionOutcomes: prev.visionOutcomes.map((o) => (o.id === id ? { ...o, ...p } : o)) }));
  return (
    <Card title="Outcome simulator">
      <div className="grid gap-3 md:grid-cols-3">
        {KINDS.map((k) => {
          const rows = data.visionOutcomes.filter((o) => o.kind === k.key);
          return (
            <div key={k.key} className="min-w-0">
              <div className="mb-1 grid grid-cols-[minmax(0,1fr)_auto] items-center">
                <div className="min-w-0"><div className="text-xs text-primary">{k.label}</div><div className="truncate text-[10px] text-muted-foreground">{k.hint}</div></div>
                <Button type="button" variant="ghost" size="sm" aria-label={`Add ${k.label.toLowerCase()} scenario`} onClick={() => mutate((prev) => ({ visionOutcomes: [...prev.visionOutcomes, { id: uid(), kind: k.key }] }))}><Plus className="h-4 w-4" /></Button>
              </div>
              {rows.length === 0 && <p className="text-[11px] text-muted-foreground">No scenario yet.</p>}
              <ul className="flex flex-col gap-2">
                {rows.map((o) => (
                  <li key={o.id} className="flex flex-col gap-1 rounded-md border border-border/60 p-2">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-1">
                      <AutoText label={`${k.label} scenario title`} placeholder="Scenario" value={o.title} onSave={(v) => patch(o.id, { title: v || undefined })} />
                      <Button type="button" variant="ghost" size="icon" className="h-9 w-9" aria-label={`Delete ${k.label.toLowerCase()} scenario`} onClick={() => mutate((prev) => ({ visionOutcomes: prev.visionOutcomes.filter((x) => x.id !== o.id) }))}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                    <details>
                      <summary className="cursor-pointer text-[11px] text-primary">Actions, obstacles, consequences, prevention</summary>
                      <div className="mt-1 flex flex-col gap-1">
                        {FIELDS.map((f) => (
                          <AutoText key={f.key} multiline label={`${k.label} ${f.label}`} placeholder={f.label} value={o[f.key] as string | undefined} onSave={(v) => patch(o.id, { [f.key]: v || undefined })} />
                        ))}
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
