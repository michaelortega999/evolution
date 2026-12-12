export type MindMap = { id: string; title: string; deleted?: boolean };
export type MindReference = { kind: "goals" | "evoTasks" | "notes" | "projects" | "visionOutcomes"; id: string };
export type MindNode = { id: string; mapId: string; title: string; body: string; x: number; y: number; parentId?: string; color: "primary" | "secondary" | "muted"; reference?: MindReference; eventId?: string; goalId?: string; deleted?: boolean };
export type MindEdge = { id: string; mapId: string; from: string; to: string; deleted?: boolean };
export function canParent(nodes: MindNode[], child: string, parent: string): boolean {
  const c = nodes.find(n => n.id === child && !n.deleted);
  if (!c) return false;
  const seen = new Set([child]);
  let id: string | undefined = parent;
  while (id) {
    if (seen.has(id)) return false;
    seen.add(id);
    const n = nodes.find(n => n.id === id && n.mapId === c.mapId && !n.deleted);
    if (!n) return false;
    id = n.parentId;
  }
  return true;
}
export function canConnect(nodes: MindNode[], edges: MindEdge[], mapId: string, from: string, to: string) {
  return from !== to && [from,to].every(id => nodes.some(n => n.id === id && n.mapId === mapId && !n.deleted)) && !edges.some(e => !e.deleted && e.mapId === mapId && ((e.from === from && e.to === to) || (e.to === from && e.from === to)));
}
export const mindNodeColor = (c: MindNode["color"]) => c === "secondary" ? "var(--evo-secondary)" : c === "muted" ? "var(--evo-muted)" : "var(--evo-primary)";
