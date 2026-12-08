import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Maximize2, Minimize2, Plus, Target, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { uid, type VisionBoardItem, type VisionTileSize } from "@/lib/evolution-data";
import { goalFromVisionCard, linkGoal, moveBoardItem, sortBoard } from "@/lib/vision";
import { checkVisionImage, deleteVisionImage, uploadVisionImage } from "@/lib/vision-images";
import { AutoText, Card, FocusSelect, RecordLink, RecordSelect, dayLabel, useSignedImage, useVision } from "./shared";

const SIZE_CLASS: Record<VisionTileSize, string> = {
  small: "col-span-1",
  medium: "col-span-1 sm:col-span-2",
  large: "col-span-1 sm:col-span-2 lg:col-span-3 xl:col-span-4",
};

export function MountainBackdrop() {
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 w-full opacity-[0.16]" viewBox="0 0 800 300" preserveAspectRatio="none">
      <defs>
        <linearGradient id="vmt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--primary)" stopOpacity="0.9" />
          <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 300 L120 150 L190 210 L320 70 L430 190 L520 120 L640 220 L720 160 L800 210 L800 300Z" fill="url(#vmt)" />
      <path d="M0 300 L120 150 L190 210 L320 70 L430 190 L520 120 L640 220 L720 160 L800 210" fill="none" stroke="var(--primary)" strokeWidth="1.5" />
      <path d="M0 300 L90 230 L210 260 L360 170 L470 250 L600 200 L800 270" fill="none" stroke="var(--primary)" strokeWidth="1" opacity="0.6" />
    </svg>
  );
}

export function Board() {
  const { data, mutate, userId, demo } = useVision();
  const [full, setFull] = useState(false);
  const [title, setTitle] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const items = sortBoard(data.visionBoard);

  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [full]);

  const patch = (id: string, p: Partial<VisionBoardItem>) =>
    mutate((prev) => ({ visionBoard: prev.visionBoard.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  // One tap: a new goal with the card's title and date, linked back through goalIds (one update).
  const toGoal = (item: VisionBoardItem) => {
    const goalId = uid();
    mutate((prev) => {
      const card = prev.visionBoard.find((x) => x.id === item.id);
      if (!card || card.goalIds?.some((g) => prev.goals.some((x) => x.id === g))) return {};
      return {
        goals: [...prev.goals, goalFromVisionCard(card, goalId)],
        visionBoard: prev.visionBoard.map((x) => (x.id === item.id ? linkGoal(x, goalId) : x)),
      };
    });
    toast.success(demo ? `Goal created for "${item.title}" (demo, not saved).` : `Goal created for "${item.title}".`);
  };
  const move = (id: string, to: number) => mutate((prev) => ({ visionBoard: moveBoardItem(prev.visionBoard, id, to) }));
  const add = () => {
    const t = title.trim();
    if (!t) return toast.error("Give the board item a title.");
    mutate((prev) => ({
      visionBoard: [...sortBoard(prev.visionBoard), { id: uid(), title: t, size: "small" as const, createdAt: new Date().toISOString() }]
        .map((x, i) => ({ ...x, order: i })),
    }));
    setTitle("");
  };
  const remove = (item: VisionBoardItem) => {
    mutate((prev) => ({
      visionBoard: prev.visionBoard.filter((x) => x.id !== item.id),
      visionReflections: prev.visionReflections.map((r) => (r.boardItemId === item.id ? { ...r, boardItemId: undefined } : r)),
    }));
    deleteVisionImage(item.imagePath, userId).catch(() => undefined);
  };

  return (
    <Card
      title="Vision board"
      className={full ? "fixed inset-0 z-50 overflow-auto rounded-none bg-background" : "flex flex-col overflow-hidden lg:flex-1"}
      actions={
        <Button type="button" variant="ghost" size="sm" onClick={() => setFull((f) => !f)} aria-pressed={full}>
          {full ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          <span className="sr-only sm:not-sr-only">{full ? "Exit full screen" : "Full screen"}</span>
        </Button>
      }
    >
      <MountainBackdrop />
      <div className="relative flex flex-1 flex-col">
        <form className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <Input aria-label="New board item title" placeholder="Add something you're working toward" value={title} onChange={(e) => setTitle(e.target.value)} className="h-9" />
          <Button type="submit" size="sm"><Plus className="h-4 w-4" /> Add</Button>
        </form>
        {items.length === 0 ? (
          <div className="flex min-h-40 flex-1 items-center justify-center rounded-md border border-dashed border-primary/30 text-center text-sm text-muted-foreground">
            Your board is empty. Add a title above, then a picture, date and focus area.
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-label="Board items">
            {items.map((item, i) => (
              <li
                key={item.id}
                draggable
                onDragStart={(e) => { setDragId(item.id); e.dataTransfer.effectAllowed = "move"; }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); if (dragId && dragId !== item.id) move(dragId, i); setDragId(null); }}
                onDragEnd={() => setDragId(null)}
                className={`${SIZE_CLASS[item.size ?? "small"]} ${dragId === item.id ? "opacity-50" : ""}`}
              >
                <Tile item={item} index={i} count={items.length} hasGoal={!!item.goalIds?.some((g) => data.goals.some((x) => x.id === g))} onGoal={() => toGoal(item)} onPatch={(p) => patch(item.id, p)} onMove={(to) => move(item.id, to)} onRemove={() => remove(item)} />
              </li>
            ))}
          </ul>
        )}
        {!userId && <p className="mt-2 text-[11px] text-muted-foreground">{demo ? "Pictures are turned off in the demo." : "Sign in to add pictures."}</p>}
      </div>
    </Card>
  );
}

function Tile({ item, index, count, hasGoal, onGoal, onPatch, onMove, onRemove }: {
  item: VisionBoardItem; index: number; count: number; hasGoal: boolean; onGoal: () => void;
  onPatch: (p: Partial<VisionBoardItem>) => void; onMove: (to: number) => void; onRemove: () => void;
}) {
  const { userId, demo } = useVision();
  const img = useSignedImage(item.imagePath, userId);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const upload = async (f: File | undefined) => {
    if (!f) return;
    const problem = checkVisionImage(f);
    if (problem) return toast.error(problem);
    if (demo) return toast.info("Pictures are turned off in the demo.");
    if (!userId) return toast.error("Sign in to add pictures.");
    setBusy(true);
    try {
      const old = item.imagePath;
      const path = await uploadVisionImage(userId, item.id, f);
      onPatch({ imagePath: path });
      if (old) deleteVisionImage(old, userId).catch(() => undefined);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <article className="hud-card h-full overflow-hidden bg-background/70" aria-label={`Board item ${item.title}`}>
      {item.imagePath && (
        <div className="aspect-[16/9] w-full bg-background/60">
          {img.src ? <img src={img.src} alt={item.title} className="h-full w-full object-cover" loading="lazy" />
            : <div className="flex h-full items-center justify-center text-xs text-muted-foreground">{img.failed ? "Picture unavailable" : "Loading picture…"}</div>}
        </div>
      )}
      <div className="flex flex-col gap-2 p-3">
        <AutoText label={`Title for ${item.title}`} value={item.title} onSave={(v) => v.trim() && onPatch({ title: v.trim() })} />
        <AutoText label={`Note for ${item.title}`} value={item.note} placeholder="Why it matters" multiline onSave={(v) => onPatch({ note: v || undefined })} />
        <details className="group">
          <summary className="cursor-pointer text-[11px] text-primary">Date, focus & links</summary>
          <div className="mt-2 flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-2">
          <Input aria-label={`Target date for ${item.title}`} type="date" className="h-9 text-sm" value={item.targetDate ?? ""} onChange={(e) => onPatch({ targetDate: e.target.value || undefined })} />
          <FocusSelect label={`Focus area for ${item.title}`} value={item.focusArea} onChange={(v) => onPatch({ focusArea: v })} />
        </div>
        <RecordSelect kind="goal" label={`Linked goal for ${item.title}`} value={item.goalIds?.[0]} onChange={(v) => onPatch({ goalIds: v ? [v] : undefined })} />
        <RecordSelect kind="task" label={`Linked task for ${item.title}`} value={item.taskIds?.[0]} onChange={(v) => onPatch({ taskIds: v ? [v] : undefined })} />
        <RecordSelect kind="event" label={`Linked event for ${item.title}`} value={item.calendarEventIds?.[0]} onChange={(v) => onPatch({ calendarEventIds: v ? [v] : undefined })} />
          </div>
        </details>
        {!hasGoal && (
          <Button type="button" variant="outline" size="sm" className="h-8 self-start gap-1.5 text-xs" aria-label={`Turn ${item.title} into a goal`} onClick={onGoal}>
            <Target className="h-3.5 w-3.5" /> Turn into goal
          </Button>
        )}
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {item.targetDate && <span className="text-[11px] text-muted-foreground">{dayLabel(item.targetDate)}</span>}
          <RecordLink kind="goal" id={item.goalIds?.[0]} />
          <RecordLink kind="task" id={item.taskIds?.[0]} />
          <RecordLink kind="event" id={item.calendarEventIds?.[0]} />
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <select aria-label={`Size of ${item.title}`} className="h-8 rounded-md border border-border bg-background/60 px-2 text-xs" value={item.size ?? "small"} onChange={(e) => onPatch({ size: e.target.value as VisionTileSize })}>
            <option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option>
          </select>
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={`Move ${item.title} earlier`} disabled={index === 0} onClick={() => onMove(index - 1)}><ArrowUp className="h-4 w-4" /></Button>
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={`Move ${item.title} later`} disabled={index === count - 1} onClick={() => onMove(index + 1)}><ArrowDown className="h-4 w-4" /></Button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" aria-label={`Picture for ${item.title}`} onChange={(e) => upload(e.target.files?.[0])} />
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={item.imagePath ? `Replace picture for ${item.title}` : `Add picture for ${item.title}`} disabled={busy || !userId} onClick={() => fileRef.current?.click()}><ImagePlus className="h-4 w-4" /></Button>
          <Button type="button" variant="ghost" size="icon" className="ml-auto h-8 w-8" aria-label={`Remove ${item.title}`} onClick={onRemove}><Trash2 className="h-4 w-4" /></Button>
        </div>
      </div>
    </article>
  );
}
