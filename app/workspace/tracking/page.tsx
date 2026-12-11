import { profileFields } from "../../../lib/profile";
import Link from "next/link";
import { ArrowUpRight, ClipboardList, Plus } from "lucide-react";
import { auditStages } from "../../../lib/rounds";
import { displayDate } from "../../../lib/format";
import { requireAccount } from "../../../lib/session";
import { getApplication, listApplications, submittedProfile, submissionsFor } from "../../../lib/store";
import { publishApplication, replyToReview } from "../../actions";
import { Outcome, Timeline } from "../../application-status";
import { ActionForm } from "../../forms";
import { WorkspaceNav } from "../workspace-nav";

export const metadata = { title: "Applicant tracking" };

export default async function TrackingPage({ searchParams }: { searchParams: Promise<{ application?: string; add?: string }> }) {
  const session = await requireAccount("employer");
  const scope = { companyId: session.company_id! };
  const applications = listApplications(scope);
  const query = await searchParams;
  const selected = query.add ? undefined : query.application ?? applications[0]?.id;
  const active = selected ? getApplication(scope, selected) : undefined;
  const profile = active && submittedProfile(session.company_id!,active.id);
  const submission = active && submissionsFor(session).find((item) => item.application_id === active.id);
  return <div className="workspace">
    <aside className="sidebar"><WorkspaceNav active="tracking" /></aside>
    <main className="main" id="main-content">
      <div className="intro"><div><p className="section-label"><ClipboardList size={17} /> {session.company}{session.peer_id ? " · Synthetic workspace" : ""}</p>
        <h1>Applicant tracking</h1>
        <p className="role">Publish application stages, documented decisions, and recruiter responses.</p></div>
        <Link className="visualize" href="/workspace/tracking?add=1"><Plus size={17} /> Add application</Link>
      </div>
      <div className="portal-grid">
        <aside className="paper-panel application-list"><h2>Applications <span>{applications.length}</span></h2>
          <nav aria-label="Employer applications">
            {applications.map(({ id, reference, role, outcome }) => <Link key={id} href={"/workspace/tracking?application=" + id}
              aria-current={id === selected ? "page" : undefined}>
              <span><strong>{role}</strong><small>{reference}</small><Outcome outcome={outcome} /></span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>)}
          </nav>
          {applications.length === 0 && <p>Add an application to start sharing updates.</p>}
        </aside>
        <div className="portal-details">
          {submission && <section className="paper-panel"><h2>Application from {profile?.name ?? submission.name}</h2><p>{submission.email}</p>{profile ? <><a className="group-link" href={"/resume?application="+submission.application_id}>Download submitted résumé</a><dl className="decision-record">{profileFields.filter(f=>f.key!=="name" && profile[f.key]).map(f=><div key={f.key}><dt>{f.label}</dt><dd>{profile[f.key]}</dd></div>)}</dl></> : <><h3>Relevant experience</h3><p className="preserve-lines">{submission.statement}</p></>}</section>}
          {active?.review && <section className="paper-panel">
            <h2>Recruiter review</h2>
            <p>{active.review.responded ? "Responded" : "New request"} · {displayDate(active.review.created)}</p>
            <p className="preserve-lines">{active.review.message}</p>
            {active.review.responded ? <div className="review-response"><strong>Published response</strong>
              <p className="preserve-lines">{active.review.response}</p></div> :
              <ActionForm key={active.id + "-review"} action={replyToReview.bind(null, active.id)} label="Publish recruiter response">
                <label>Response to applicant<textarea name="response" rows={4} required maxLength={3000} /></label>
              </ActionForm>}
          </section>}
          {active || !selected ? <section className="paper-panel">
            <h2>{active ? "Update " + active.reference : "Add an application"}</h2>
            <p>{active ? "Updates appear in the applicant’s portal." : "Use the email associated with the applicant’s FairHire account."}</p>
            <ActionForm key={active?.id ?? "new"} action={publishApplication.bind(null, active?.id)} label={active ? "Publish update" : "Create application"}>
              {!active && <div className="form-grid">
                <label>Application reference<input name="reference" required maxLength={100} /></label>
                {session.peer_id ? <p>New applications go to this workspace’s demo applicant.</p> : <label>Applicant email<input name="email" type="email" required maxLength={254} /></label>}
              </div>}
              <label>Role<input name="role" required defaultValue={active?.role} maxLength={120} /></label>
              <div className="form-grid">
                <label>Current stage<select name="stage" defaultValue={active?.stage}>{auditStages.map((stage) => <option key={stage}>{stage}</option>)}</select></label>
                <label>Outcome<select name="outcome" defaultValue={active?.outcome}>
                  <option>In progress</option><option>Rejected</option><option>Offer</option><option>Hired</option><option>Withdrawn</option>
                </select></label>
              </div>
              <label>Relevant job criteria<input name="criterion" defaultValue={active?.criterion} maxLength={500} /></label>
              <label>Documented decision reason<textarea name="reason" defaultValue={active?.reason} maxLength={3000} rows={3} /></label>
              <label>Recorded AI involvement<textarea name="ai" defaultValue={active?.ai} maxLength={2000} rows={3} /></label>
              <label className="checkbox-label"><input name="review" type="checkbox" defaultChecked={active?.review_allowed === 1} /> Offer recruiter review for a rejected application</label>
            </ActionForm>
          </section> : <section className="paper-panel"><h2>Application unavailable</h2><p>Select a record belonging to your company.</p></section>}
          {active && <section className="paper-panel"><h2>Published stage history</h2><Timeline events={active.timeline} /></section>}
        </div>
      </div>
    </main>
  </div>;
}


