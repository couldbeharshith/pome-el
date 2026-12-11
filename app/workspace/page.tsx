import { Activity, Database, GitCompareArrows, Plus } from "lucide-react";
import Link from "next/link";
import { auditStages } from "../../lib/rounds";
import { displayDate, percent, signedGap } from "../../lib/format";
import { requireAccount } from "../../lib/session";
import { getRound, listRounds } from "../../lib/store";
import type { AuditResult } from "../../lib/audit";
import { updateInvestigation } from "../actions";
import { AuditEvidence } from "../audit-evidence";
import { ActionForm } from "../forms";
import { WorkspaceNav } from "./workspace-nav";

export const metadata = { title: "Employer workspace" };

function RoundComparison({ current, previous, name, stage }: {
  current: AuditResult; previous: AuditResult; name: string; stage?: string;
}) {
  const dimensions = current.evidence.flatMap((dimension) => {
    const reference = previous.evidence.find(({ id }) => id === dimension.id);
    if (!reference) return [];
    const groups = new Map(reference.rows.map((row) => [row.group, row]));
    return [{ ...dimension, comparisons: dimension.rows.map((row) => ({ row, previous: groups.get(row.group) })) }];
  });
  return <section className="paper-panel compare-panel">
    <h2><GitCompareArrows size={18} /> Compare with {name}</h2>
    <p>Overall {stage ? "progression" : "selection"} was {percent(previous.rate)} ({previous.hires}/{previous.applicants}) in the comparison round
      {" "}and {percent(current.rate)} ({current.hires}/{current.applicants}) in this round.
      These raw rates reflect each round’s applicant mix.</p>
    {dimensions.length === 0 && <p>No audit dimensions were recorded in both rounds.</p>}
    {dimensions.map(({ id, label, comparisons }, index) => <details key={id} open={index === 0}>
      <summary>{label}</summary>
      <div className="evidence-scroll"><table className="compare-table"><thead><tr>
        <th scope="col">Group</th><th scope="col">{name}</th><th scope="col">This round</th><th scope="col">Change</th>
      </tr></thead><tbody>{comparisons.map(({ row, previous }) => <tr key={row.group}>
        <th scope="row">{row.group}</th>
        <td>{previous ? percent(previous.rate) + " (" + previous.hires + "/" + previous.applicants + ")" : "Unavailable"}</td>
        <td>{percent(row.rate)} ({row.hires}/{row.applicants})</td>
        <td>{previous ? signedGap(row.rate - previous.rate) : "—"}</td>
      </tr>)}</tbody></table></div>
    </details>)}
  </section>;
}

export default async function EmployerWorkspace({ searchParams }: {
  searchParams: Promise<{ round?: string; stage?: string; compare?: string }>;
}) {
  const session = await requireAccount("employer");
  const query = await searchParams;
  const rounds = listRounds(session.company_id!);
  const id = query.round ?? rounds[0]?.id;
  const active = id ? getRound(session.company_id!, id) : undefined;
  const stage = auditStages.find((value) => value === query.stage && active?.stages[value]);
  const comparisons = active ? rounds.filter((item) => item.id !== active.id &&
    item.role.toLowerCase() === active.role.toLowerCase() && item.synthetic === active.synthetic &&
    (!stage || getRound(session.company_id!, item.id)?.stages[stage])) : [];
  const compare = comparisons.some(({ id }) => id === query.compare) ? getRound(session.company_id!, query.compare!) : undefined;
  const result = active && (stage ? active.stages[stage] : active.audit);
  return <div className="workspace">
    <aside className="sidebar">
      <WorkspaceNav active="rounds" />
      <p className="side-label sidebar-section"><Database size={16} /> Saved rounds</p>
      <nav className="rounds" aria-label="Saved hiring rounds">
        {rounds.map((round) => <Link key={round.id} href={"/workspace?round=" + round.id} className="round-button"
          aria-current={round.id === id ? "page" : undefined}>
          <span><strong>{round.name}</strong><small>{displayDate(round.date)} · {round.status}</small></span>
          {round.id === id && <span className="active-dot" />}
        </Link>)}
      </nav>
    </aside>
    <main className="main" id="main-content">
      <div className="intro">
        <div><p className="section-label"><Activity size={16} /> {session.company}{session.peer_id ? " · Synthetic workspace" : ""}</p>
          <h1>{active?.name ?? "Hiring rounds"}</h1>
          {active && <p className="role">{active.role} <span /> Closed {displayDate(active.date)}</p>}</div>
        <Link href="/workspace/import" className="visualize"><Plus size={17} /> Import a round</Link>
      </div>
      {active && result ? <>
        <form className="audit-controls" action="/workspace">
          <input type="hidden" name="round" value={active.id} />
          <label>Outcome<select name="stage" defaultValue={stage ?? ""}>
            <option value="">Overall hiring</option>
            {auditStages.filter((key) => active.stages[key]).map((key) => <option key={key} value={key}>{key} progression</option>)}
          </select></label>
          <label>Compare with<select name="compare" defaultValue={compare?.id ?? ""}>
            <option value="">No comparison</option>
            {comparisons.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          <button className="secondary-button" type="submit">Apply filters</button>
        </form>
        <AuditEvidence key={active.id + stage} result={result} stage={stage} />
        {compare && <RoundComparison current={result} previous={stage ? compare.stages[stage] : compare.audit} name={compare.name} stage={stage} />}
        <section className="paper-panel investigation">
          <h2>Investigation log</h2>
          <p>Record what HR reviewed, what will change, and what you’ll measure in the next round.</p>
          <ActionForm key={active.id} action={updateInvestigation.bind(null, active.id)} label="Save investigation">
            <label>Status<select name="status" defaultValue={active.status}>
              <option>Open</option><option>In review</option><option>Resolved</option>
            </select></label>
            <label>Findings and follow-up<textarea name="notes" rows={4} defaultValue={active.notes} maxLength={6000} /></label>
          </ActionForm>
        </section>
      </> : <section className="paper-panel"><h2>{query.round ? "Round unavailable" : "No hiring rounds yet"}</h2>
        <p>{query.round ? "Select a saved round from your workspace." :
          "Upload the full applicant pool and the hired list for one role to run your first audit."}</p></section>}
    </main>
  </div>;
}
