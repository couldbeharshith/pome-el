import Link from "next/link";
import { requireAccount } from "../../../lib/session";
import { companyJobs, submissionsFor } from "../../../lib/store";
import { WorkspaceNav } from "../workspace-nav";
import { ActionForm } from "../../forms";
import { savePosting, closePosting } from "../../job-actions";

export default async function Roles({searchParams}:{searchParams:Promise<{edit?:string;create?:string;done?:string}>}) {
  const session = await requireAccount("employer");
  const jobs = companyJobs(session.company_id!);
  const submissions = submissionsFor(session);
  const query = await searchParams;
  const draft = jobs.find(job => job.id === query.edit && job.status==="Draft");
  return <div className="workspace"><aside className="sidebar"><WorkspaceNav active="roles"/></aside>
    <main className="main" id="main-content"><div className="intro"><div><p className="section-label">{session.company}</p>
      <h1>Manage roles</h1><p className="role">Publish vacancies and review incoming applications.</p></div>
      <Link className="visualize" href="/workspace/roles?create=1">Create role</Link></div>
      {query.done && <p role="status">{query.done==="published" ? "Role published to the applicant dashboard." : "Draft saved."}</p>}
      {(query.create || draft) && <section className="paper-panel job-board"><h2>{draft ? "Edit draft" : "Create role"}</h2>
        <ActionForm key={draft?.id ?? "new"} action={savePosting.bind(null,draft?.id)} label="Save role">
          <label>Role title<input name="title" defaultValue={draft?.title} maxLength={120} required/></label>
          <label>Location or remote arrangement<input name="location" defaultValue={draft?.location} maxLength={160} required/></label>
          <label>Responsibilities<textarea name="description" defaultValue={draft?.description} maxLength={5000} required rows={3}/></label>
          <label>Selection criteria<textarea name="criteria" defaultValue={draft?.criteria} maxLength={3000} required rows={3}/></label>
          <label>Visibility<select name="status"><option value="Draft">Draft</option><option value="Published">Published to applicants</option></select></label>
        </ActionForm></section>}
      <section className="paper-panel"><h2>Company roles</h2>{!jobs.length && <p>Create your first role to start receiving applications.</p>}
      {jobs.map(job=><details key={job.id} className="job-row"><summary>{job.title} · {job.status} · {job.applicants} applications</summary>
        <p>{job.location}</p><p className="preserve-lines">{job.description}</p><h3>Selection criteria</h3><p className="preserve-lines">{job.criteria}</p>
        {job.status==="Draft" && <Link className="group-link" href={"/workspace/roles?edit="+job.id}>Edit and publish draft</Link>}
        {submissions.filter(item=>item.job_id===job.id).map(item=><p key={item.application_id}><Link className="group-link" href={"/workspace/tracking?application="+item.application_id}>Review {item.name}’s application</Link></p>)}
        {job.status==="Published" && <ActionForm action={closePosting.bind(null,job.id)} label="Close applications"><p>Closing this role keeps submitted applications available for review.</p></ActionForm>}
      </details>)}</section>
    </main></div>;
}
