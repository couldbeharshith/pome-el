import { JobBoard, CandidateDecision } from "../jobs";
import Link from "next/link";
import { ArrowUpRight, BriefcaseBusiness, ClipboardList, MessageSquareText } from "lucide-react";
import { displayDate } from "../../lib/format";
import { requireAccount } from "../../lib/session";
import { getApplication, listApplications } from "../../lib/store";
import { submitReview } from "../actions";
import { DecisionRecord, Outcome, Timeline } from "../application-status";
import { ActionForm } from "../forms";

export const metadata = { title: "My applications" };

export default async function ApplicantPage({ searchParams }: { searchParams: Promise<{ application?: string }> }) {
  const session = await requireAccount("applicant");
  const scope = { email: session.email, companyId: session.company_id ?? "" };
  const applications = listApplications(scope);
  const { application: id } = await searchParams;
  const defaultId = applications.find((application) => application.outcome === "Rejected" && application.review_allowed)?.id ?? applications[0]?.id;
  const selected = id ?? defaultId;
  const active = selected ? getApplication(scope, selected) : undefined;
  return <main className="main portal" id="main-content">
    <div className="intro">
      <div><p className="section-label"><BriefcaseBusiness size={17} /> Applicant portal{session.peer_id ? " · Synthetic workspace" : ""}</p>
        <h1>My applications</h1>
        <p className="role">{session.company} · Signed in as {session.name}</p></div><Link className="visualize" href="/applications/profile">Applicant profile</Link>
    </div>
    <JobBoard session={session} />
    <div className="portal-grid">
      <aside className="paper-panel application-list">
        <h2>Applications <span>{applications.length}</span></h2>
        <nav aria-label="My applications">
          {applications.map((application) => <Link key={application.id} href={"/applications?application=" + application.id}
            aria-current={application.id === selected ? "page" : undefined}>
            <span className="company-mark" aria-hidden="true">{application.company.slice(0, 1)}</span>
            <span><strong>{application.role}</strong><small>{application.stage}</small><Outcome outcome={application.outcome} /></span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>)}
        </nav>
        {applications.length === 0 && <p>Apply for an open role to start tracking your application.</p>}
      </aside>
      <div className="portal-details">
        {active ? <>
          <section className="paper-panel application-detail">
            <div className="application-title"><div><p>{active.company}</p><h2>{active.role}</h2>
              <small>Applied {displayDate(active.applied)} · {active.reference}</small></div><Outcome outcome={active.outcome} /></div>
            <div className="application-sections">
              <section><h3><ClipboardList size={17} /> Stage history</h3><Timeline events={active.timeline} /></section>
              <section><h3>Decision record</h3><DecisionRecord application={active} /></section>
            </div>
          </section>
          <CandidateDecision application={active} />
          {(active.review || (active.outcome === "Rejected" && active.review_allowed === 1)) && <section className="paper-panel">
            <h2><MessageSquareText size={18} /> Recruiter review</h2>
            {active.review ? <div className="review-record">
              <p><strong>{active.review.responded ? "Response received" : "Awaiting recruiter response"}</strong> · Requested {displayDate(active.review.created)}</p>
              <p className="preserve-lines">{active.review.message}</p>
              {active.review.responded && <div className="review-response"><strong>Recruiter response</strong>
                <p className="preserve-lines">{active.review.response}</p></div>}
            </div> : <ActionForm key={active.id} action={submitReview.bind(null, active.id)} label="Request review">
              <label>What would you like the recruiter to review?<textarea name="message" required maxLength={2000} rows={3} /></label>
            </ActionForm>}
          </section>}
        </> : <section className="paper-panel"><h2>{id ? "Application unavailable" : "No application selected"}</h2>
          <p>{id ? "Choose one of your applications to see its details." : "Your stage history and decisions will appear here."}</p></section>}
      </div>
    </div>
  </main>;
}


