"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Activity, ArrowDownToLine, BriefcaseBusiness, Database, Users } from "lucide-react";
import ApplicantExplorer from "./applicant-explorer";
import { AuditEvidence } from "./audit-evidence";
import type { AuditResult } from "../lib/audit";
import { defaultRound, fixtureFiles, role, roundAssetPath, rounds, type DimensionId, type RoundId } from "../lib/rounds";

const preferredDimension: Record<RoundId, DimensionId> = {
  control: "gender", gender: "gender", intersection: "gender-region", surname: "surname", mixed: "gender",
};
const fileLabels = ["Applicant pool", "Hired applications", "Synthetic identities"];

export default function Dashboard({ initialResult }: { initialResult: AuditResult }) {
  const [round, setRound] = useState<RoundId>(defaultRound);
  const [result, setResult] = useState<AuditResult | undefined>(initialResult);
  const [failed, setFailed] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);
  const [explorer, setExplorer] = useState<{ surname?: string } | null>(null);
  const loading = !result && !failed;

  async function chooseRound(id: RoundId) {
    activeRequest.current?.abort();
    const request = new AbortController();
    activeRequest.current = request;
    setRound(id);
    setResult(undefined);
    setFailed(false);
    try {
      const response = await fetch(roundAssetPath(id, "audit.json"), { signal: request.signal });
      if (!response.ok) throw new Error("Audit request failed");
      const audit: AuditResult = await response.json();
      if (!request.signal.aborted) setResult(audit);
    } catch {
      if (!request.signal.aborted) setFailed(true);
    }
  }

  const active = rounds.find(({ id }) => id === round)!;
  return <div className="workspace">
    <aside className="sidebar">
      <p className="side-label"><Database size={16} /> Synthetic hiring rounds</p>
      <nav aria-label="Hiring rounds" className="rounds">
        {rounds.map(({ id, label, hint }) => <button type="button" key={id} aria-pressed={id === round}
          className="round-button" onClick={() => { if (id !== round || failed) void chooseRound(id); }}>
          <span><strong>{label}</strong><small>{hint}</small></span>
          {id === round && <span className="active-dot" />}
        </button>)}
      </nav>
      <div className="sources">
        <p className="side-label"><ArrowDownToLine size={16} /> Sample files</p>
        {fixtureFiles.map((file, index) => <a key={file} href={roundAssetPath(round, file)} download={"fairhire-" + round + "-" + file}>
          <span>{fileLabels[index]}</span><span className="csv-tag">CSV</span>
        </a>)}
      </div>
      <Link className="sidebar-link" href="/workspace"><BriefcaseBusiness size={16} /> Employer workspace</Link>
    </aside>
    <main id="main-content" className="main" aria-busy={loading}>
      <div className="intro">
        <div>
          <p className="section-label"><Activity size={16} /> Employer audit demo</p>
          <h1>Hiring outcomes audit</h1>
          <p className="role">{role} <span /> India</p>
        </div>
        <button type="button" className="visualize" disabled={!result} onClick={() => setExplorer({})}><Users size={17} /> Explore sample applicants</button>
      </div>
      {loading && <p className="audit-state" role="status">Loading the {active.label.toLowerCase()} audit…</p>}
      {failed && <div className="audit-state" role="alert">The audit could not be loaded.{" "}
        <button type="button" onClick={() => void chooseRound(round)}>Retry audit</button>
      </div>}
      {result && <AuditEvidence key={round} result={result} initialDimension={preferredDimension[round]}
        onExplore={(surname) => setExplorer({ surname })} />}
      {explorer && <ApplicantExplorer key={round} round={round} label={active.label}
        initialSurname={explorer.surname} onClose={() => setExplorer(null)} />}
    </main>
  </div>;
}
