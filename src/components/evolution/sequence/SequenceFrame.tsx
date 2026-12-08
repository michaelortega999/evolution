import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { SEQUENCE, SEQUENCE_STEPS, horizontalDirection, interactionBlocked, WheelIntent } from "./navigation";
import "./sequence.css";

type Props = { active: number; onNavigate: (index: number) => void; children: ReactNode[] };
/** Visited panels stay mounted. Hidden panels are inert; drafts and scroll containers remain intact. */
export function SequenceFrame({ active, onNavigate, children }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const scroll = useRef([0, 0, 0]);
  const panels = useRef<(HTMLElement | null)[]>([]);
  const navigate = (index: number) => {
    scroll.current[active] = panels.current[active]?.scrollTop ?? scroll.current[active];
    onNavigate(index);
  };
  useLayoutEffect(() => {
    const panel = panels.current[active];
    if (panel) panel.scrollTop = scroll.current[active];
  }, [active]);
  const visited = useRef(new Set<number>());
  const previous = useRef(active);
  const direction = active >= previous.current ? 1 : -1;
  visited.current.add(active);
  useEffect(() => { previous.current = active; }, [active]);
  const latest = useRef({ active, onNavigate });
  latest.current = { active, onNavigate: navigate };
  useEffect(() => {
    const el = root.current!;
    const wheel = new WheelIntent();
    let touch: { id: number; x: number; y: number } | null = null;
    const canMove = (d: number) => latest.current.active + d >= 0 && latest.current.active + d < SEQUENCE.length;
    const wheelHandler = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || touch || interactionBlocked(e.target, el)) { wheel.total = 0; return; }
      const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientWidth : 1;
      const intent = horizontalDirection(e.deltaX, e.deltaY, 2);
      if (!intent) { wheel.feed(0, e.deltaY, performance.now()); return; }
      if (!canMove(intent) && !(wheel.locked && performance.now() - wheel.last <= 240)) { wheel.total = 0; return; }
      // Cancel only deliberate horizontal movement inside this workspace, leave fresh boundary gestures native; consume the remainder of an accepted burst.
      e.preventDefault();
      const d = wheel.feed(e.deltaX * scale, e.deltaY * scale, performance.now());
      if (d && canMove(d)) latest.current.onNavigate(latest.current.active + d);
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || !e.isPrimary || interactionBlocked(e.target, el)) { touch = null; return; }
      // Leave screen-edge gestures to the browser/OS.
      if (e.clientX < 28 || e.clientX > window.innerWidth - 28) return;
      touch = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    const up = (e: PointerEvent) => {
      const t = touch; touch = null;
      if (!t || t.id !== e.pointerId || interactionBlocked(e.target, el)) return;
      const d = horizontalDirection(t.x - e.clientX, t.y - e.clientY, 85);
      if (d && canMove(d)) latest.current.onNavigate(latest.current.active + d);
    };
    const cancel = () => { touch = null; };
    const key = (e: KeyboardEvent) => {
      if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey || e.repeat || e.defaultPrevented || (!(e.target instanceof Element && e.target.closest(".sequence-nav")) && interactionBlocked(e.target, el))) return;
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (d && canMove(d)) { e.preventDefault(); latest.current.onNavigate(latest.current.active + d); }
    };
    el.addEventListener("wheel", wheelHandler, { passive: false });
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key);
    return () => {
      el.removeEventListener("wheel", wheelHandler); el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key);
    };
  }, []);
  return <div className="evolution-sequence" ref={root}>
    <nav className="sequence-nav" aria-label="Think, envision, execute" aria-keyshortcuts="Alt+Shift+ArrowLeft Alt+Shift+ArrowRight" title="Swipe or Alt + Shift + ← / →">
      <button className="sequence-arrow" aria-label="Previous workspace" disabled={active === 0} onClick={() => navigate(active - 1)}>‹</button>
      <div className="sequence-nodes">{SEQUENCE_STEPS.map((s, i) => <button key={s.node} id={`sequence-tab-${i}`} aria-current={active === i ? "step" : undefined} aria-controls={`sequence-panel-${i}`} aria-label={`${String(i + 1).padStart(2, "0")} ${s.step}: ${s.workspace}`} onClick={() => navigate(i)}>
        <span className="sequence-halo" aria-hidden="true"><NodeIcon index={i} /></span>
        <span className="sequence-dot" aria-hidden="true" />
        <span className="sequence-node-name" aria-hidden="true">{s.node}</span>
        <span className="sequence-step" aria-hidden="true">{String(i + 1).padStart(2, "0")} — {s.step}</span>
        <small aria-hidden="true">{s.workspace}</small>
      </button>)}</div>
      <button className="sequence-arrow" aria-label="Next workspace" disabled={active === 2} onClick={() => navigate(active + 1)}>›</button>
    </nav>
    <div className="sr-only" role="status" aria-live="polite">{SEQUENCE[active]}</div>
    {SEQUENCE.map((name, i) => <section key={name} ref={el => { panels.current[i] = el; }} onScroll={e => { if (latest.current.active === i) scroll.current[i] = e.currentTarget.scrollTop; }} id={`sequence-panel-${i}`} aria-labelledby={`sequence-tab-${i}`} hidden={active !== i} inert={active !== i} className="sequence-panel" style={{ "--sequence-enter": `${direction * 28}px` } as React.CSSProperties}>
      {visited.current.has(i) ? children[i] : null}
    </section>)}
  </div>;
}

/** Line-art holographic marks from the Sequence 001 design: Evo core, Vision peaks, Goals checklist. */
export function NodeIcon({ index }: { index: number }) {
  return <svg className="sequence-icon" viewBox="0 0 48 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
    {index === 0 ? <><circle cx="24" cy="16" r="14" strokeDasharray="2.2 2.2" /><circle cx="24" cy="16" r="10" /><ellipse cx="24" cy="16" rx="7" ry="5.2" transform="rotate(-28 24 16)" /><circle cx="24" cy="16" r="2.6" fill="currentColor" stroke="none" /></>
      : index === 1 ? <><path d="M5 29 17 9l8 13 6-9 12 16Z" /><path d="M17 9l3 20M31 13l-2 16" /></>
      : <>{[7, 16, 25].map(y => <g key={y}><rect x="9" y={y - 3} width="6" height="6" rx="1.2" /><path d={`M20 ${y}h19`} /></g>)}</>}
  </svg>;
}
