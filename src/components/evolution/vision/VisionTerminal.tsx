import { useState } from "react";
import { useEvolutionData } from "@/lib/evolution-data";
import { AnnualTimeline } from "./AnnualTimeline";
import { Board } from "./Board";
import { DisciplineLoop } from "./DisciplineLoop";
import { Milestones } from "./Milestones";
import { Outcomes } from "./Outcomes";
import { SaveStatus, VisionCtx, useUserId, type Store } from "./shared";
import { FocusAreas, TimeEngine } from "./TimeEngine";

const TABS = [
  { key: "board", label: "Board" },
  { key: "time", label: "Time" },
  { key: "timeline", label: "Timeline" },
  { key: "outcomes", label: "Outcomes" },
  { key: "milestones", label: "Milestones" },
  { key: "loop", label: "Loop" },
] as const;
export type VisionTab = (typeof TABS)[number]["key"];
type Tab = VisionTab;

/**
 * `demo` swaps in an in-memory store for the public demo: no user id, no uploads, nothing saved.
 * `tab`/`onTabChange` let a parent (the demo's Evo guide) pick the section shown below lg.
 */
export function VisionTerminal({ demo, tab: tabProp, onTabChange }: { demo?: Store; tab?: Tab; onTabChange?: (t: Tab) => void } = {}) {
  const real = useEvolutionData();
  const realUserId = useUserId();
  const store = demo ?? real;
  const userId = demo ? null : realUserId;
  const [ownTab, setOwnTab] = useState<Tab>("board");
  const tab = tabProp ?? ownTab;
  const setTab = (t: Tab) => { setOwnTab(t); onTabChange?.(t); };
  // Below lg only the chosen section shows; on desktop every section shows in the grid.
  const vis = (k: Tab) => (tab === k ? "" : "hidden lg:block");
  return (
    <VisionCtx.Provider value={{ ...store, userId, demo: !!demo }}>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <div role="tablist" aria-label="Vision sections" className="flex gap-1 overflow-x-auto lg:hidden">
            {TABS.map((t) => (
              <button key={t.key} role="tab" type="button" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
                className={`shrink-0 rounded-md border px-3 py-1.5 text-xs ${tab === t.key ? "border-primary text-primary" : "border-border text-muted-foreground"}`}>
                {t.label}
              </button>
            ))}
          </div>
          <div className="hidden lg:block" />
          <SaveStatus />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div id="vision-board" className={`lg:flex lg:flex-col ${vis("board")}`}><Board /></div>
          <div id="vision-time" className={`flex flex-col gap-4 ${vis("time")}`}>
            <TimeEngine />
            <FocusAreas />
          </div>
          <div id="vision-timeline" className={`lg:col-span-2 ${vis("timeline")}`}><AnnualTimeline /></div>
          <div id="vision-outcomes" className={vis("outcomes")}><Outcomes /></div>
          <div id="vision-milestones" className={vis("milestones")}><Milestones /></div>
          <div id="vision-loop" className={`lg:col-span-2 ${vis("loop")}`}><DisciplineLoop /></div>
        </div>
      </div>
    </VisionCtx.Provider>
  );
}
