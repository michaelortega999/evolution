import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Eye } from "lucide-react";
import { HomeShell } from "../HomeShell";
import { EmbeddedModule, ModuleLayout } from "../ModuleLayout";
import { VisionTerminal } from "../vision/VisionTerminal";
import { GoalsWorkspace } from "../GoalsWorkspace";
import { useKeyboardShortcuts } from "@/lib/use-keyboard-shortcuts";
import { SequenceFrame } from "./SequenceFrame";

export function SequenceWorkspace(props: { active: number; search: string; chat: ReactNode }) {
  const [owner, setOwner] = useState(0);
  const [changing, setChanging] = useState(false);
  useEffect(() => {
    const start = () => { setChanging(true); setOwner(n => n + 1); };
    const end = () => setChanging(false);
    window.addEventListener("evolution:owner-changing", start);
    window.addEventListener("evolution:owner-changed", end);
    return () => { window.removeEventListener("evolution:owner-changing", start); window.removeEventListener("evolution:owner-changed", end); };
  }, []);
  return changing ? <p role="status">Loading your workspace…</p> : <Workspaces key={owner} {...props} />;
}
function Workspaces({ active, search, chat }: { active: number; search: string; chat: ReactNode }) {
  const navigate = useNavigate();
  useKeyboardShortcuts();
  const chatSearch = useRef<Record<string, string>>({ section: "evo" });
  const goalsSearch = useRef<Record<string, string>>({});
  if (active === 0) chatSearch.current = Object.fromEntries(new URLSearchParams(search));
  if (active === 2) goalsSearch.current = Object.fromEntries(new URLSearchParams(search));
  function go(index: number) {
    if (index === active) return;
    // Evo owns its conversation URL; capture its latest c value before leaving.
    if (active === 0) chatSearch.current = Object.fromEntries(new URLSearchParams(window.location.search));
    void navigate({ to: index === 0 ? "/" : index === 1 ? "/vision" : "/goals", search: (index === 0 ? chatSearch.current : index === 2 ? goalsSearch.current : {}) as any, resetScroll: false });
  }
  return <HomeShell tabletSidebar><EmbeddedModule.Provider value={true}>
    <SequenceFrame active={active} onNavigate={go}>
      {[
        chat,
        <ModuleLayout key="vision" number="09" title="Vision Terminal" subtitle="Board · timelines · milestones · reflections" icon={Eye}><VisionTerminal /></ModuleLayout>,
        <GoalsWorkspace key="goals" section={goalsSearch.current.section} />,
      ]}
    </SequenceFrame>
  </EmbeddedModule.Provider></HomeShell>;
}
