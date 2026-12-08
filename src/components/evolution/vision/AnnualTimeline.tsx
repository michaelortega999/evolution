import { useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { VisionMonth } from "@/lib/evolution-data";
import { monthId, monthsOfYear, upsertMonth } from "@/lib/vision";
import { checkVisionImage, deleteVisionImage, uploadVisionImage } from "@/lib/vision-images";
import { AutoText, Card, FocusSelect, field, useSignedImage, useVision } from "./shared";

const NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
type View = "year" | "quarter" | "month";

export function AnnualTimeline() {
  const { data } = useVision();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [view, setView] = useState<View>("year");
  const [sel, setSel] = useState(now.getMonth() + 1);
  const months = monthsOfYear(data.visionMonths, year);
  const shown = view === "year" ? months : view === "quarter"
    ? months.slice(Math.floor((sel - 1) / 3) * 3, Math.floor((sel - 1) / 3) * 3 + 3)
    : months.filter((m) => m.month === sel);

  return (
    <Card
      title={`Annual timeline · ${year}`}
      actions={
        <>
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Previous year" onClick={() => setYear((y) => y - 1)}><ChevronLeft className="h-4 w-4" /></Button>
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Next year" onClick={() => setYear((y) => y + 1)}><ChevronRight className="h-4 w-4" /></Button>
          <div role="group" aria-label="Timeline view" className="ml-1 flex gap-1">
            {(["year", "quarter", "month"] as View[]).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                className={`rounded border px-2 py-0.5 text-[11px] capitalize ${view === v ? "border-primary text-primary" : "border-border text-muted-foreground"}`}>{v}</button>
            ))}
          </div>
        </>
      }
    >
      {view !== "year" && (
        <div className="mb-2 flex flex-wrap gap-1" role="group" aria-label="Choose month">
          {NAMES.map((n, i) => (
            <button key={n} type="button" aria-pressed={sel === i + 1} onClick={() => setSel(i + 1)}
              className={`rounded px-1.5 py-0.5 text-[11px] ${sel === i + 1 ? "bg-primary/20 text-primary" : "text-muted-foreground"}`}>{n}</button>
          ))}
        </div>
      )}
      <ul className={`grid gap-2 ${view === "year" ? "grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-12" : view === "quarter" ? "grid-cols-1 md:grid-cols-3" : "grid-cols-1"}`}>
        {shown.map(({ month, record }) => (
          <li key={month} className="min-w-0">
            {view === "year"
              ? <MonthChip year={year} month={month} record={record} current={year === now.getFullYear() && month === now.getMonth() + 1} onOpen={() => { setSel(month); setView("month"); }} />
              : <MonthEditor year={year} month={month} record={record} />}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function monthMilestones<T extends { date: string }>(ms: T[], year: number, month: number): T[] {
  const key = `${year}-${String(month).padStart(2, "0")}`;
  return ms.filter((m) => m.date.startsWith(key));
}

function MonthChip({ year, month, record, current, onOpen }: { year: number; month: number; record: VisionMonth | null; current: boolean; onOpen: () => void }) {
  const { data } = useVision();
  const dated = monthMilestones(data.visionMilestones, year, month);
  return (
    <button type="button" onClick={onOpen} aria-label={`Open ${NAMES[month - 1]} ${year}`}
      className={`flex h-full min-h-20 w-full flex-col rounded-md border p-2 text-left ${current ? "border-primary" : "border-border/60"} hover:border-primary`}>
      <span className="flex items-center justify-between text-[11px] text-primary">{NAMES[month - 1]}{record?.done && <Check className="h-3 w-3" />}</span>
      <span className="mt-1 line-clamp-2 text-[11px] text-foreground">{record?.objective || <span className="text-muted-foreground">—</span>}</span>
      {dated.length > 0 && <span className="mt-auto text-[10px] text-muted-foreground">{dated.filter((m) => m.done).length}/{dated.length} milestones</span>}
    </button>
  );
}

function MonthEditor({ year, month, record }: { year: number; month: number; record: VisionMonth | null }) {
  const { data, mutate, userId, demo } = useVision();
  const img = useSignedImage(record?.imagePath, userId);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const label = `${NAMES[month - 1]} ${year}`;
  const patch = (p: Partial<VisionMonth>) => mutate((prev) => ({ visionMonths: upsertMonth(prev.visionMonths, year, month, p) }));
  const dated = monthMilestones(data.visionMilestones, year, month);
  const linked = (record?.milestoneIds ?? []).filter((id) => !dated.some((m) => m.id === id));

  const upload = async (f?: File) => {
    if (!f) return;
    const problem = checkVisionImage(f);
    if (problem) return toast.error(problem);
    if (demo) return toast.info("Pictures are turned off in the demo.");
    if (!userId) return toast.error("Sign in to add pictures.");
    setBusy(true);
    try {
      const old = record?.imagePath;
      patch({ imagePath: await uploadVisionImage(userId, monthId(year, month), f) });
      if (old) deleteVisionImage(old, userId).catch(() => undefined);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Upload failed."); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ""; }
  };

  return (
    <article className="flex flex-col gap-2 rounded-md border border-border/60 p-3" aria-label={label}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h3 className="text-sm text-primary">{label}</h3>
        <Button type="button" variant={record?.done ? "default" : "outline"} size="sm" aria-pressed={!!record?.done} onClick={() => patch({ done: !record?.done })}>
          <Check className="h-3.5 w-3.5" /> {record?.done ? "Done" : "Mark done"}
        </Button>
      </div>
      {record?.imagePath && (
        <div className="aspect-[16/7] overflow-hidden rounded bg-background/60">
          {img.src ? <img src={img.src} alt={`${label} picture`} className="h-full w-full object-cover" loading="lazy" />
            : <div className="flex h-full items-center justify-center text-xs text-muted-foreground">{img.failed ? "Picture unavailable" : "Loading picture…"}</div>}
        </div>
      )}
      <AutoText label={`Objective for ${label}`} placeholder="Objective for this month" value={record?.objective} onSave={(v) => patch({ objective: v || undefined })} />
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <FocusSelect label={`Focus area for ${label}`} value={record?.focusArea} onChange={(v) => patch({ focusArea: v })} />
        <input ref={fileRef} type="file" className="hidden" accept="image/jpeg,image/png,image/webp,image/gif" aria-label={`Picture for ${label}`} onChange={(e) => upload(e.target.files?.[0])} />
        <Button type="button" variant="outline" size="sm" disabled={busy || !userId} onClick={() => fileRef.current?.click()}><ImagePlus className="h-4 w-4" /> Picture</Button>
      </div>
      <div>
        <div className="hud-label text-[10px] text-muted-foreground">Milestones & deadlines</div>
        {dated.length === 0 && linked.length === 0 && <p className="text-[11px] text-muted-foreground">None this month.</p>}
        <ul className="text-xs">
          {dated.map((m) => (
            <li key={m.id} className={m.done ? "text-muted-foreground line-through" : ""}>{m.date} · {m.title}</li>
          ))}
          {linked.map((id) => {
            const m = data.visionMilestones.find((x) => x.id === id);
            return (
              <li key={id} className="flex items-center gap-1">
                {m ? <span>{m.date} · {m.title}</span> : <span className="text-muted-foreground">Linked milestone removed</span>}
                <button type="button" aria-label="Unlink milestone" onClick={() => patch({ milestoneIds: record?.milestoneIds?.filter((x) => x !== id) })}><X className="h-3 w-3" /></button>
              </li>
            );
          })}
        </ul>
        {data.visionMilestones.length > 0 && (
          <select aria-label={`Link a milestone to ${label}`} className={`${field} mt-1`} value="" onChange={(e) => e.target.value && patch({ milestoneIds: [...(record?.milestoneIds ?? []), e.target.value] })}>
            <option value="">Link another milestone…</option>
            {data.visionMilestones.filter((m) => !(record?.milestoneIds ?? []).includes(m.id)).map((m) => <option key={m.id} value={m.id}>{m.date} · {m.title}</option>)}
          </select>
        )}
      </div>
      <AutoText label={`Reflection for ${label}`} placeholder="Monthly reflection" multiline value={record?.reflection} onSave={(v) => patch({ reflection: v || undefined })} />
    </article>
  );
}
