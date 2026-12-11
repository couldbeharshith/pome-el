import { Check, Circle, CircleHelp } from "lucide-react";
import { displayDate } from "../lib/format";
import type { Application, StageEvent } from "../lib/store";

export function Outcome({ outcome }: { outcome: Application["outcome"] }) {
  return <span className="outcome" data-outcome={outcome}><Circle size={8} fill="currentColor" />{outcome}</span>;
}

export function Timeline({ events }: { events: StageEvent[] }) {
  return <ol className="timeline">{events.map(({ date, stage, outcome }, index) => {
    const current = index === events.length - 1;
    return <li key={date + index} aria-current={current ? "step" : undefined}>
      <span className="timeline-marker">{current ? <Circle size={10} fill="currentColor" /> : <Check size={13} />}</span>
      <div><strong>{stage}</strong><small>{outcome} · {displayDate(date)}</small></div>
    </li>;
  })}</ol>;
}

export function DecisionRecord({ application }: { application: Application }) {
  const { reason, criterion, ai, outcome } = application;
  if (outcome === "In progress") return <div className="inline-notice"><CircleHelp size={18} /> A decision has yet to be recorded.</div>;
  return <dl className="decision-record">
    <div><dt>Decision reason</dt><dd>{reason || "The employer has not provided a decision reason."}</dd></div>
    {(criterion || reason) && <div><dt>Job criteria</dt><dd>{criterion || "The relevant criteria were not recorded."}</dd></div>}
    <div><dt>AI involvement</dt><dd>{ai || "AI involvement was not recorded for this decision."}</dd></div>
  </dl>;
}
