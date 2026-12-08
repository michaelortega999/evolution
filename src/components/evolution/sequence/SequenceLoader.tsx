import { useEffect, useState, type ReactNode } from "react";
import { NodeIcon } from "./SequenceFrame";
import { SEQUENCE_HEART, SEQUENCE_STEPS } from "./navigation";
import "./sequence.css";

/**
 * App loading screen in the Sequence 001 style: the halo travels Evo → Vision → Goals
 * while the session is checked, with the core promise always on screen.
 */
export function SequenceLoader({ status, alert = false, children }: { status: string; alert?: boolean; children?: ReactNode }) {
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (alert || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setActive((a) => (a + 1) % SEQUENCE_STEPS.length), 900);
    return () => clearInterval(t);
  }, [alert]);
  const step = SEQUENCE_STEPS[active];
  return (
    <main className="sequence-loader">
      <div className="sequence-loader-card">
        <p className="sequence-loader-title">Evolution Sequence 001</p>
        <div className="sequence-nodes sequence-loader-nodes" aria-hidden="true">
          {SEQUENCE_STEPS.map((s, i) => (
            <div key={s.node} className="sequence-loader-node" aria-current={active === i ? "step" : undefined}>
              <span className="sequence-halo"><NodeIcon index={i} /></span>
              <span className="sequence-dot" />
              <span className="sequence-node-name">{s.node}</span>
              <span className="sequence-step">{String(i + 1).padStart(2, "0")} — {s.step}</span>
              <small>{s.workspace}</small>
            </div>
          ))}
        </div>
        <p className="sequence-loader-purpose" aria-hidden="true"><b>{step.workspace}:</b> {step.purpose}</p>
      </div>
      <p className="sequence-loader-heart">{SEQUENCE_HEART}</p>
      <p className="sequence-loader-status" role={alert ? "alert" : "status"}>{status}</p>
      {children}
    </main>
  );
}

const SEEN = "evolution:intro-seen";
let introUntil: number | null = null;
/** Hold the loader briefly on the first open in each tab so one full Evo → Vision → Goals pass is visible. */
export function useIntroHold(ms = 2000) {
  const [hold, setHold] = useState(true);
  useEffect(() => {
    if (introUntil === null) {
      let seen = true;
      try { seen = sessionStorage.getItem(SEEN) === "1"; sessionStorage.setItem(SEEN, "1"); } catch { /* storage blocked: skip the hold */ }
      introUntil = seen ? 0 : Date.now() + ms;
    }
    const left = introUntil - Date.now();
    if (left <= 0) { setHold(false); return; }
    const t = setTimeout(() => setHold(false), left);
    return () => clearTimeout(t);
  }, [ms]);
  return hold;
}
