import { useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { localISO } from "@/lib/utils";
import { uid, type VisionMilestone } from "@/lib/evolution-data";
import { AutoText, Card, FocusSelect, RecordLink, RecordSelect, dayLabel, useVision } from "./shared";

export function Milestones() {
  const { data, mutate } = useVision();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => localISO());
  const list = [...data.visionMilestones].sort((a, b) => Number(a.done) - Number(b.done) || a.date.localeCompare(b.date));
  const patch = (id: string, p: Partial<VisionMilestone>) => mutate((prev) => ({ visionMilestones: prev.visionMilestones.map((m) => (m.id === id ? { ...m, ...p } : m)) }));
  const add = () => {
    const t = title.trim();
    if (!t || !date) return toast.error("Add a milestone title and date.");
    mutate((prev) => ({ visionMilestones: [...prev.visionMilestones, { id: uid(), title: t, date, done: false }] }));
    setTitle("");
  };
  const remove = (id: string) => mutate((prev) => ({
    visionMilestones: prev.visionMilestones.filter((m) => m.id !== id),
    visionMonths: prev.visionMonths.map((mo) => (mo.milestoneIds?.includes(id) ? { ...mo, milestoneIds: mo.milestoneIds.filter((x) => x !== id) } : mo)),
  }));
  return (
    <Card title="Milestones" className="h-full">
      <form className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] lg:grid-cols-[minmax(0,1fr)_auto]" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <Input aria-label="New milestone title" placeholder="New milestone" className="h-9 col-span-2 sm:col-span-1 lg:col-span-2" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Input aria-label="New milestone date" type="date" className="h-9 w-full sm:w-36 lg:w-full" value={date} onChange={(e) => setDate(e.target.value)} />
        <Button type="submit" size="sm" aria-label="Add milestone"><Plus className="h-4 w-4" /></Button>
      </form>
      {list.length === 0 ? <p className="text-sm text-muted-foreground">No milestones yet.</p> : (
        <ul className="flex max-h-[28rem] flex-col gap-2 overflow-y-auto pr-1">
          {list.map((m) => (
            <li key={m.id} className="rounded-md border border-border/60 p-2">
              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
                <Button type="button" variant="outline" size="icon" className="h-7 w-7" aria-pressed={m.done} aria-label={m.done ? `Mark ${m.title} not done` : `Mark ${m.title} done`} onClick={() => patch(m.id, { done: !m.done })}>
                  {m.done && <Check className="h-3.5 w-3.5" />}
                </Button>
                <AutoText label={`Title for milestone ${m.title}`} value={m.title} className={m.done ? "line-through text-muted-foreground" : ""} onSave={(v) => v.trim() && patch(m.id, { title: v.trim() })} />
                <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label={`Delete milestone ${m.title}`} onClick={() => remove(m.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 pl-9">
                <span className="text-[11px] text-primary">{m.done ? "Completed" : dayLabel(m.date)}</span>
                <RecordLink kind="goal" id={m.goalId} />
                <RecordLink kind="task" id={m.taskId} />
                <RecordLink kind="event" id={m.calendarEventId} />
              </div>
              <details className="pl-9">
                <summary className="cursor-pointer text-[11px] text-muted-foreground">Reschedule, focus & links</summary>
                <div className="mt-1 grid gap-1 sm:grid-cols-2">
                  <Input aria-label={`Date for milestone ${m.title}`} type="date" className="h-9 text-sm" value={m.date} onChange={(e) => e.target.value && patch(m.id, { date: e.target.value })} />
                  <FocusSelect label={`Focus area for milestone ${m.title}`} value={m.focusArea} onChange={(v) => patch(m.id, { focusArea: v })} />
                  <RecordSelect kind="goal" label={`Goal for milestone ${m.title}`} value={m.goalId} onChange={(v) => patch(m.id, { goalId: v })} />
                  <RecordSelect kind="task" label={`Task for milestone ${m.title}`} value={m.taskId} onChange={(v) => patch(m.id, { taskId: v })} />
                  <RecordSelect kind="event" label={`Event for milestone ${m.title}`} value={m.calendarEventId} onChange={(v) => patch(m.id, { calendarEventId: v })} />
                </div>
                <p className="mt-1 text-[10px] text-muted-foreground">Changing the date here moves only this milestone. Edit linked tasks or events on their own pages.</p>
              </details>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
