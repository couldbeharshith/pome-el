"use client";

import { useState, type CSSProperties } from "react";
import { ChartNoAxesColumnIncreasing, CircleHelp, ScanLine } from "lucide-react";
import { auditPolicy, type AuditResult, type Comparison } from "../lib/audit";
import type { DimensionId } from "../lib/rounds";
import { percent, signedGap } from "../lib/format";

function Row({ row, overall, onExplore }: { row: Comparison; overall: number; onExplore?: () => void }) {
  const stats = {
    "--overall": percent(overall), "--point": percent(row.rate),
    "--low": percent(row.interval[0]), "--high": percent(row.interval[1]),
  } as CSSProperties;
  const p = row.adjustedP;
  return <div role="row" className={"evidence-row " + (row.flagged ? "has-flag" : "")}>
    <div role="rowheader" className="group-label">
      {onExplore ? <button type="button" className="group-link" onClick={onExplore}>{row.group}</button> : row.group}
      {row.flagged && <span className="flag-mark" aria-label="Flagged for review" />}
    </div>
    <div role="cell" className="rate-cell">
      <span className="numbers">{row.hires} / {row.applicants}</span>
      <strong className="rate-value">{percent(row.rate)}</strong>
      <small className="rest-count">Others {row.rest.hires} / {row.rest.applicants}</small>
    </div>
    <div role="cell" className="plot-cell">
      <div className="plot-track" style={stats} aria-hidden="true"><span className="interval" /><span className="estimate" /></div>
      <span className="sr-only">95% interval {percent(row.interval[0])} to {percent(row.interval[1])}</span>
    </div>
    <div role="cell" className="adjustment">
      <span>{row.difference === null ? "—" : signedGap(row.difference)}</span>
      <small>{p === null ? "No test" : (row.method === "unadjusted" ? "Raw · " : "Adjusted · ") +
        (p < 0.001 ? "p < .001" : "p " + p.toFixed(3))}</small>
    </div>
  </div>;
}

export function AuditEvidence({ result, initialDimension, onExplore, stage }: {
  result: AuditResult;
  initialDimension?: DimensionId;
  onExplore?: (surname: string) => void;
  stage?: string;
}) {
  const [dimension, setDimension] = useState(initialDimension);
  const [limit, setLimit] = useState(10);
  const current = result.evidence.find(({ id }) => id === dimension) ?? result.evidence[0];
  const ranked = [...(current?.rows ?? [])].sort((a, b) => Number(b.flagged) - Number(a.flagged) || b.applicants - a.applicants || a.group.localeCompare(b.group));
  const flagged = result.evidence.filter(({ rows }) => rows.some((row) => row.flagged));
  return <>
    <section className="summary" aria-label="Audit totals">
      <div><span>{stage ? "Eligible at prior stage" : "Applicants"}</span><strong>{result.applicants}</strong></div>
      <div><span>{stage ? "Reached " + stage.toLowerCase() : "Hired"}</span><strong>{result.hires}</strong></div>
      <div><span>{stage ? "Progression rate" : "Selection rate"}</span><strong>{percent(result.rate)}</strong></div>
      <div><span>Review signals</span><strong className={result.flags ? "signal-count" : ""}>{result.flags}</strong></div>
    </section>
    {current && <section className="evidence" aria-labelledby="evidence-title">
      <div className="evidence-heading">
        <div><h2 id="evidence-title"><ChartNoAxesColumnIncreasing size={19} /> {stage ? "Stage progression evidence" : "Selection evidence"}</h2>
          <p>{stage ? "Rates use the group members who reached the preceding recorded stage." :
            "Rates use each group’s own applicant pool. The gap compares each group with all other applicants."}</p></div>
        <div className="plot-legend"><span /> {percent(result.rate)} overall</div>
      </div>
      <div className="dimensions" role="group" aria-label="Audit dimension">
        {result.evidence.map(({ id, label, rows }) => {
          const flags = rows.filter((row) => row.flagged).length;
          return <button type="button" key={id} aria-pressed={id === current.id} onClick={() => { setDimension(id); setLimit(10); }}>
            {label}{flags > 0 && <span className="dimension-count" aria-label={flags + " review signals"}>{flags}</span>}
          </button>;
        })}
      </div>
      {ranked.length ? <div className="evidence-scroll"><div className="evidence-table" role="table" aria-label={current.label + " evidence"}>
        <div role="row" className="table-head">
          <span role="columnheader">Group</span>
          <span role="columnheader">{stage ? "Progressed / eligible" : "Hired / applied"}</span>
          <span role="columnheader" className="axis"><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></span>
          <span role="columnheader" className="adjustment-heading">Gap vs. others</span>
        </div>
        {ranked.slice(0, limit).map((row) => <Row key={row.group} row={row} overall={result.rate}
          onExplore={current.id === "surname" && onExplore ? () => onExplore(row.group) : undefined} />)}
      </div></div> : <p className="audit-state">There are no eligible applicants for this view.</p>}
      {ranked.length > limit && <div className="surname-options">
        <span>Showing {limit} of {ranked.length} groups</span>
        <button type="button" className="text-button" onClick={() => setLimit(limit + 25)}>Show more groups</button>
      </div>}
      <p className="chart-note"><span className="interval-key" /> 95% Wilson interval for the raw rate</p>
    </section>}
    <div className="evidence-footer">
      <section className="review">
        <ScanLine size={20} />
        <div><h2>{result.flags ? "Patterns to investigate" : "No statistical review signals"}</h2>
          <p>{result.flags ? "Review the assessment criteria, reviewer notes, and stage records for " +
            flagged.map(({ label }) => label.toLowerCase()).join(", ") + ". These outcomes alone cannot establish bias or identify its cause."
            : result.tests ? "None of the supported comparisons met both review thresholds." :
              "This view has no supported statistical comparisons. Use the raw counts and intervals to review the available evidence."}</p>
          {result.concentrations.length > 0 && <ul className="concentration-list">
            {result.concentrations.map(({ dimension, group, hires, applicants }) => <li key={dimension + group}>
              All {hires} {stage ? "people who progressed" : "hires"} were in {group} ({dimension.toLowerCase()}), which accounts for {applicants} of {result.applicants} eligible applicants.
            </li>)}
          </ul>}
        </div>
      </section>
      <details className="method">
        <summary><CircleHelp size={17} /> Audit method</summary>
        <p>Groups are compared with the rest of the pool. Adjusted gaps standardize rates across the recorded qualification bands. Raw gaps use unadjusted rates when a qualification comparison is unavailable.</p>
        <p>Holm correction covers {result.tests} two-sided exact tests in this view. A signal requires a corrected p-value below {auditPolicy.alpha}
          {" "}and an absolute gap of at least {auditPolicy.minimumDifference * 100} percentage points.
          Tests require {auditPolicy.minimumGroupSize} people in each comparison group. Adjusted tests require complete qualification data and at least {auditPolicy.minimumInBand} people on each side within each represented band.</p>
      </details>
    </div>
  </>;
}
