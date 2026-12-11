import { FileUp } from "lucide-react";
import { dimensions } from "../../../lib/rounds";
import { requireAccount } from "../../../lib/session";
import { importRound } from "../../actions";
import { ActionForm } from "../../forms";
import { WorkspaceNav } from "../workspace-nav";

export const metadata = { title: "Import a hiring round" };

export default async function ImportPage() {
  const session = await requireAccount("employer");
  return <div className="workspace">
    <aside className="sidebar"><WorkspaceNav active="import" /></aside>
    <main id="main-content" className="main">
      <div className="intro"><div><p className="section-label"><FileUp size={16} /> {session.company}</p>
        <h1>Import a hiring round</h1>
        <p className="role">Upload two CSVs for a single role. FairHire matches them by application ID.</p>
      </div></div>
      <div className="import-grid">
        <section className="paper-panel">
          <ActionForm action={importRound} label="Run and save audit">
            <div className="form-grid">
              <label>Round name<input name="name" maxLength={100} required /></label>
              <label>Closing date<input name="date" type="date" required /></label>
            </div>
            <label>Role<input name="role" maxLength={120} required /></label>
            <div className="form-grid">
              <label>Applicant pool CSV<input name="applicants" type="file" accept=".csv,text/csv" required /></label>
              <label>Hired applications CSV<input name="hires" type="file" accept=".csv,text/csv" required /></label>
            </div>
            <div className="dimension-picker" role="group" aria-label="Audit dimensions">
              <strong>Audit dimensions</strong>
              <p>Choose the recorded fields you are authorized to use for this audit question.</p>
              <div>{dimensions.map(({ id, label }) => <label key={id} className="checkbox-label">
                <input type="checkbox" name="dimensions" value={id} /> {label}
              </label>)}</div>
            </div>
            {session.peer_id && <p className="muted-note">Use synthetic records in the demo.</p>}
          </ActionForm>
        </section>
        <section className="paper-panel upload-help">
          <h2>CSV format</h2>
          <p>Both files require <code>application_id</code>. Each ID must be unique in its file. A header-only hired list represents zero hires.</p>
          <p>The applicant file must include the fields for the dimensions you select.</p>
          <dl className="column-list">
            <div><dt>Gender and region</dt><dd><code>gender</code>, <code>home_region</code></dd></div>
            <div><dt>Last name</dt><dd><code>surname_audit_group</code></dd></div>
            <div><dt>Ethnicity and race</dt><dd><code>self_reported_ethnicity</code>, <code>self_reported_race</code></dd></div>
            <div><dt>Age and height</dt><dd><code>age_years</code>, <code>height_cm</code></dd></div>
          </dl>
          <p>Optional <code>qualification_band</code> values are Foundation, Proficient, and Advanced. Optional <code>furthest_stage</code> values are Application, Screening, Work sample, Interview, Offer, and Hired. Record stages for the full pool to audit progression.</p>
          <p>Keep names and contact information out of audit files. FairHire saves aggregate results. Each file can contain up to 5,000 applications and be up to 4 MB.</p>
          <div className="sample-links">
            <a className="group-link" href="/data/intersection/applicants.csv" download>Sample applicant CSV</a>
            <a className="group-link" href="/data/intersection/hired.csv" download>Sample hired CSV</a>
          </div>
        </section>
      </div>
    </main>
  </div>;
}
