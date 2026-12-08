// First-week checklist for new users: four small steps through Evo -> Vision -> Goals.
// Derived only from the user's own data; nothing here writes.
import type { EvolutionData } from "./evolution-data";

export type FirstWeekStep = { id: "evo" | "dream" | "milestone" | "task"; label: string; hint: string; href: string; done: boolean };

export function firstWeekSteps(d: Pick<EvolutionData, "profile" | "visionBoard" | "visionMilestones" | "evoTasks">): FirstWeekStep[] {
  return [
    { id: "evo", label: "Chat with Evo once", hint: "Tell Evo one thing you want.", href: "/?section=evo", done: !!d.profile.firstWeek?.evoChattedAt },
    { id: "dream", label: "Add one dream", hint: "Put it on your Vision board.", href: "/vision", done: d.visionBoard.length > 0 },
    { id: "milestone", label: "Set one milestone", hint: "A dated checkpoint toward it.", href: "/vision", done: d.visionMilestones.length > 0 },
    { id: "task", label: "Finish one task", hint: "Small steps count.", href: "/notes", done: d.evoTasks.some((t) => t.status === "Done") },
  ];
}

/** Visible until every step is done or the user hides it. */
export function showFirstWeek(d: Parameters<typeof firstWeekSteps>[0]): boolean {
  if (d.profile.firstWeek?.dismissedAt) return false;
  return firstWeekSteps(d).some((s) => !s.done);
}
