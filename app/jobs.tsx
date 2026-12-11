import Link from "next/link";
import { companyJobs, getProfile, submissionsFor, type Session, type Application } from "../lib/store";
import { ActionForm } from "./forms";
import { apply, decide } from "./job-actions";

export function JobBoard({session}: {session: Session}) {
  const ready = !!getProfile(session.id);
  const jobs = companyJobs(session.company_id ?? "",true);
  const submissions = submissionsFor(session);
  return <section className="paper-panel job-board"><h2>Open roles at {session.company ?? "this company"}</h2>
    {!jobs.length && <p>There are no open roles right now.</p>}
    {jobs.map(job => {
      const prior = submissions.find(item => item.job_id === job.id);
      return <article className="job-row" key={job.id}><div className="posting-line"><div><h3>{job.title}</h3><p>{job.location}</p></div>
        {prior ? <Link className="group-link" href={"/applications?application="+prior.application_id}>View application</Link> :
          ready ? <ActionForm action={apply.bind(null,job.id)} label="Apply">{null}</ActionForm> :
          <Link className="visualize" href="/applications/profile">Complete profile to apply</Link>}</div>
        <details><summary>Role details</summary><p className="preserve-lines">{job.description}</p><h3>Selection criteria</h3><p className="preserve-lines">{job.criteria}</p></details>
      </article>;
    })}
  </section>;
}
export function CandidateDecision({application}: {application: Application}) {
  if (!["In progress","Offer"].includes(application.outcome)) return null;
  return <details className="paper-panel"><summary>Respond to this application</summary>
    <ActionForm action={decide.bind(null,application.id)} label="Confirm response"><label>Response<select name="choice" defaultValue="" required>
      <option disabled value="">Choose a response</option>
      {application.outcome==="Offer" && <option value="accept">Accept offer</option>}
      <option value="withdraw">{application.outcome==="Offer" ? "Decline offer and withdraw" : "Withdraw application"}</option>
    </select></label></ActionForm>
  </details>;
}

