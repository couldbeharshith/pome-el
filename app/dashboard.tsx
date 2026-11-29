"use client";

import { useRef, useState, type CSSProperties } from "react";
import {
  Activity, ArrowDownToLine, ArrowUpRight, ChartNoAxesColumnIncreasing,
  CircleHelp, Database, ScanLine, Users,
} from "lucide-react";
import ApplicantExplorer from "./applicant-explorer";
import type { AuditResult, Comparison } from "../lib/audit";
import { defaultRound, fixtureFiles, role, roundAssetPath, rounds, type DimensionId, type RoundId } from "../lib/rounds";

const preferredDimension: Record<RoundId, DimensionId> = {
  control: "gender",
  gender: "gender",
  intersection: "gender-region",
  surname: "surname",
  mixed: "gender",
};

const fileLabels = ["Applicant pool", "Hired applications", "Applicant names"];

const percent = (fraction: number) => (fraction * 100).toFixed(1) + "%";
const signedGap = (fraction: number) => {
  const points = Math.abs(fraction * 100) < 0.05 ? 0 : fraction * 100;
  return (points > 0 ? "+" : "") + points.toFixed(1) + " pp";
};

function displayP(value: number | null) {
  if (value === null) return "—";
  return value < 0.001 ? "< 0.001" : value.toFixed(3);
}

function EvidenceRow({ row, overall, onExplore }: { row: Comparison; overall: number; onExplore?: () => void }) {
  const stats = {
    "--overall": percent(overall), "--point": percent(row.rate),
    "--low": percent(row.interval[0]), "--high": percent(row.interval[1]),
  } as CSSProperties;
  return (
    <div role="row" className={"evidence-row " + (row.flagged ? "has-flag" : "")}>
      <div role="rowheader" className="group-label">
        {onExplore ? <button type="button" className="group-link"
          aria-label={"Explore applicants with last name " + row.group} onClick={onExplore}>{row.group}</button> : row.group}
        {row.flagged && <span className="flag-mark" aria-label="Review signal" />}
      </div>
      <div role="cell" className="rate-cell">
        <span className="numbers">{row.hires} / {row.applicants}</span>
        <span className="rate-value">{percent(row.rate)}</span>
      </div>
      <div role="cell" className="plot-cell">
        <div className="plot-track" style={stats} aria-hidden="true">
          <span className="interval" /><span className="estimate" />
        </div>
        <span className="sr-only">95% interval {percent(row.interval[0])} to {percent(row.interval[1])}</span>
      </div>
      <div role="cell" className="adjustment">
        <span>{row.difference === null ? "—" : signedGap(row.difference)}</span>
        <small>{row.adjustedP === null ? "Small sample" : "p " + displayP(row.adjustedP)}</small>
      </div>
    </div>
  );
}

export default function Dashboard({ initialResult }: { initialResult: AuditResult }) {
  const [round, setRound] = useState<RoundId>(defaultRound);
  const [result, setResult] = useState<AuditResult | undefined>(initialResult);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [dimension, setDimension] = useState<DimensionId>(preferredDimension[defaultRound]);
  const activeRequest = useRef<AbortController | null>(null);
  const [explorer, setExplorer] = useState<{ surname?: string } | null>(null);
  const [allSurnames, setAllSurnames] = useState(false);

  async function chooseRound(id: RoundId) {
    activeRequest.current?.abort();
    const request = new AbortController();
    activeRequest.current = request;
    setRound(id);
    setAllSurnames(false);
    setResult(undefined);
    setDimension(preferredDimension[id]);
    setLoading(true);
    setFailed(false);
    try {
      const response = await fetch(roundAssetPath(id, "audit.json"), { signal: request.signal });
      if (!response.ok) throw new Error("Audit request failed");
      const audit: AuditResult = await response.json();
      if (!request.signal.aborted) setResult(audit);
    } catch {
      if (!request.signal.aborted) setFailed(true);
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  }

  const active = rounds.find(({ id }) => id === round)!;
  const current = result?.evidence.find(({ id }) => id === dimension);
  const surnameView = current?.id === "surname";
  const surnameRows = surnameView ? [...current.rows].sort((a, b) =>
    Number(b.flagged) - Number(a.flagged) || b.applicants - a.applicants || a.group.localeCompare(b.group),
  ) : [];
  const visibleRows = surnameView ? (allSurnames ? surnameRows : surnameRows.slice(0, 8)) : current?.rows ?? [];
  const flaggedDimensions = result?.evidence.filter(({ rows }) => rows.some((row) => row.flagged)) ?? [];

  return (
    <div className="app-shell">
      <header className="masthead">
        <div className="brand"><span className="brand-icon"><ScanLine size={19} /></span>
          <strong>FairHire<span> Analytics</span></strong>
        </div>
        <span className="project">PoME Research Project</span>
        <span className="data-label"><i /> Demo data</span>
      </header>
      <div className="workspace">
        <aside className="sidebar">
          <p className="side-label"><Database size={16} /> Hiring rounds</p>
          <nav aria-label="Hiring rounds" className="rounds">
            {rounds.map(({ id, label, hint }) => (
              <button type="button" key={id} aria-pressed={id === round}
                className="round-button" onClick={() => { if (id !== round || failed) void chooseRound(id); }}>
                <span><strong>{label}</strong><small>{hint}</small></span>
                {id === round && <span className="active-dot" />}
              </button>
            ))}
          </nav>
          <div className="sources">
            <p className="side-label"><ArrowDownToLine size={16} /> Round data</p>
            {fixtureFiles.map((file, index) => <a key={file} href={roundAssetPath(round, file)} download={"fairhire-" + round + "-" + file}>
              <span>{fileLabels[index]}</span><span className="csv-tag">CSV</span>
            </a>)}
          </div>
        </aside>
        <main className="main" aria-busy={loading}>
          <div className="intro">
            <div>
              <p className="section-label"><Activity size={16} /> Employer audit</p>
              <h1>Hiring outcomes audit</h1>
              <p className="role">{role} <span /> India</p>
            </div>
            <button type="button" className="visualize" disabled={!result}
              onClick={() => setExplorer({})}><Users size={17} /> Explore applicants</button>
          </div>

          {loading && <p className="audit-state" role="status">Loading the {active.label.toLowerCase()} audit…</p>}
          {failed && <div className="audit-state" role="alert">The audit could not be loaded.{" "}
            <button type="button" onClick={() => void chooseRound(round)}>Retry audit</button>
          </div>}
          {result && current && <>
            <section className="summary" aria-label="Hiring round totals">
              <div><span>Applicants</span><strong>{result.applicants}</strong></div>
              <div><span>Hires</span><strong>{result.hires}</strong></div>
              <div><span>Selection rate</span><strong>{percent(result.rate)}</strong></div>
              <div><span>Review signals</span><strong className={result.flags ? "signal-count" : ""}>{result.flags}</strong></div>
            </section>

            <section className="evidence" aria-labelledby="evidence-title">
              <div className="evidence-heading">
                <div><h2 id="evidence-title"><ChartNoAxesColumnIncreasing size={19} /> Selection evidence</h2>
                  <p>Each group’s hires as a share of its own applicants.</p></div>
                <div className="plot-legend"><span /> {percent(result.rate)} round rate</div>
              </div>
              <div className="dimensions" role="group" aria-label="Group applicants by">
                {result.evidence.map(({ id, label, rows }) => {
                  const flags = rows.filter((row) => row.flagged).length;
                  return <button type="button" key={id} aria-pressed={id === dimension} onClick={() => setDimension(id)}>
                    {label}{flags > 0 && (round === "mixed"
                      ? <span className="dimension-count" aria-label={flags + " review signals"}>{flags}</span>
                      : <i aria-label="Review signals present" />)}
                  </button>;
                })}
              </div>
              <div className="evidence-table" role="table" aria-label={current.label + " selection evidence"}>
                <div role="row" className="table-head">
                  <span role="columnheader">Group</span>
                  <span role="columnheader">Hires / n · Rate</span>
                  <span role="columnheader" className="axis">
                    <span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span>
                  </span>
                  <span role="columnheader" className="adjustment-heading">Adjusted gap</span>
                </div>
                {visibleRows.map((row) => <EvidenceRow key={row.group} row={row} overall={result.rate}
                  onExplore={surnameView ? () => setExplorer({ surname: row.group }) : undefined} />)}
              </div>
              {surnameView && surnameRows.length > 8 && <div className="surname-options">
                <span>Choose a last name to see its applicants. Small groups show raw counts and rates.</span>
                <button type="button" className="text-button" aria-expanded={allSurnames}
                  onClick={() => setAllSurnames((value) => !value)}>
                  {allSurnames ? "Show fewer last names" : "Show all " + surnameRows.length + " last names"}
                </button>
              </div>}
              <p className="chart-note">
                <span className="interval-key" /> 95% interval for the raw rate
                <span className="note-divider" /> Adjusted gap compares each group with all other applicants at the same qualification mix.
              </p>
            </section>

            <div className="evidence-footer">
              <section className="review" aria-labelledby="review-title">
                <ArrowUpRight size={20} />
                <div>
                  <h2 id="review-title">{result.flags ? "What to investigate" : "No review signals detected"}</h2>
                  {result.flags ? <p>
                    Flags were found for {flaggedDimensions.map(({ label }) => label.toLowerCase()).join(", ")}.
                    {" "}Review assessment criteria, reviewer notes, and stage records for the flagged groups.
                    Outcome data alone cannot identify the cause.
                  </p> : <p>None of the {result.tests} supported comparisons met the review threshold. Smaller gaps can still warrant review.</p>}
                </div>
              </section>
              <details className="method">
                <summary><CircleHelp size={17} /> Audit method</summary>
                <p>Applicants and hires are joined by application ID. The model compares groups within the same
                  qualification band, then weights each band by its share of the applicant pool.</p>
                <p>Two-sided exact tests use Holm correction across {result.tests} supported comparisons.
                  Flags require an adjusted p-value below 0.05 and an absolute gap of at least 10 percentage points.
                  Tests require 20 applicants per comparison group and 3 per group in each band. The chart uses Wilson intervals.</p>
              </details>
            </div>
          </>}
        </main>
      </div>
      {explorer && <ApplicantExplorer key={round} round={round} label={active.label}
        initialSurname={explorer.surname} onClose={() => setExplorer(null)} />}
    </div>
  );
}
