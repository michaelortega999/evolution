export const SEQUENCE = ["Evo Chat", "Vision Board", "Goals & Tasks"] as const;
/** Sequence 001 node copy: short node name, verb step and the workspace it opens. */
export const SEQUENCE_STEPS = [
  { node: "Evo", step: "Think", workspace: "Chat with Evo", purpose: "Organize your thoughts and establish direction." },
  { node: "Vision", step: "Envision", workspace: "Vision Board", purpose: "Visualize the future you're building." },
  { node: "Goals", step: "Execute", workspace: "Goals & Tasks", purpose: "Translate that vision into measurable action." },
] as const;
/** The heart of Evolution OS in one line, shown on the loading screen every time the app opens. */
export const SEQUENCE_HEART = "Think with Evo. Envision your future. Execute with goals and tasks.";
export function sequenceIndex(path: string, search: string): number | null {
  const q = new URLSearchParams(search);
  if (path === "/vision" && !q.get("section")) return 1;
  if (path === "/goals" && [null, "goals", "planner"].includes(q.get("section"))) return 2;
  if (path === "/" && q.get("section") === "evo" && !q.get("tool") && [null, "chat"].includes(q.get("view"))) return 0;
  return null;
}
export function horizontalDirection(x: number, y: number, threshold: number) {
  return Math.abs(x) >= threshold && Math.abs(x) > Math.abs(y) * 1.8 ? (x > 0 ? 1 : -1) : 0;
}
/** One navigation per wheel burst, including momentum; never accumulate vertical scrolling. */
export class WheelIntent {
  last = -Infinity; total = 0; locked = false;
  feed(x: number, y: number, now: number) {
    if (now - this.last > 240) { this.total = 0; this.locked = false; }
    this.last = now;
    if (!horizontalDirection(x, y, 2)) { this.total = 0; return 0; }
    if (this.locked) return 0;
    if (Math.sign(x) !== Math.sign(this.total)) this.total = 0;
    this.total += x;
    const direction = horizontalDirection(this.total, 0, 100);
    if (direction) this.locked = true;
    return direction;
  }
}
export const INTERACTIVE = 'input,textarea,select,button,a,[contenteditable]:not([contenteditable="false"]),[role="slider"],[role="dialog"],[role="textbox"],[draggable="true"],[data-sequence-no-swipe]';
export function interactionBlocked(target: EventTarget | null, boundary: HTMLElement): boolean {
  if (!(target instanceof Element)) return true;
  if (target.closest(INTERACTIVE)) return true;
  for (let el: Element | null = target; el && el !== boundary; el = el.parentElement) {
    const style = getComputedStyle(el);
    if (/(auto|scroll)/.test(style.overflowX) && el.scrollWidth > el.clientWidth + 2) return true;
  }
  return !!window.getSelection()?.toString() || !!document.querySelector('[role="dialog"], [aria-modal="true"]') ||
    !!document.activeElement?.matches('input,textarea,select,[contenteditable]:not([contenteditable="false"])');
}
