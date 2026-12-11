import { FlaskConical } from "lucide-react";
import { percent } from "../../lib/format";
import { loadSurvey } from "../../lib/research";

export const metadata = { title: "PoME survey research" };
export const dynamic = "force-dynamic";

export default async function ResearchPage() {
  let survey = null;
  let error = false;
  try {
    survey = await loadSurvey();
  } catch {
    error = true;
  }
  const categories = [...new Set(survey?.items.map(({ category }) => category))];
  return <main className="main research" id="main-content">
    <div className="intro"><div><p className="section-label"><FlaskConical size={17} /> PoME research · Phase II</p>
      <h1>Applicant perspectives on AI hiring</h1>
      <p className="role">Survey responses about transparency, perceived bias, fairness, trust, and willingness to apply.</p>
    </div></div>
    {survey ? <>
      <section className="research-overview" aria-label="Survey overview">
        <div><strong>{survey.total}</strong><span>Survey responses</span></div>
        <p>Respondents compared recruiter-only and AI-assisted screening and described what they want to know during a hiring process. These are self-reported perceptions. The employer dashboard uses hiring records to measure selection outcomes.</p>
      </section>
      <nav className="workspace-nav research-nav" aria-label="Survey topics">
        {categories.map((category) => <a key={category} href={"#" + category.toLowerCase().replaceAll(" ", "-")}>{category}</a>)}
        <a href="#willingness">Willingness to apply</a>
      </nav>
      {categories.map((category) => <section key={category} className="research-section" id={category.toLowerCase().replaceAll(" ", "-")}>
        <h2>{category}</h2><div className="research-grid">
          {survey.items.filter((item) => item.category === category).map(({ index, title, options, total }) => <section key={title} className="paper-panel survey-card">
            <h3>{title}</h3><p>{total} responses{index === 4 || index === 9 ? " · Five-point scale" : ""}</p>
            {index === 3 && total > 0 && options.every(({ label }) => ["I have not had an AI-assisted interview", "I am unsure whether AI was used"].includes(label)) && <p>No respondents reported a confirmed AI-assisted interview, so satisfaction cannot be estimated from this sample.</p>}
            <ul>{options.map(({ label, count }) => <li key={label}>
              <div><span>{label}</span><strong>{count} <small>({percent(count / total)})</small></strong></div>
              <span className="survey-track" aria-hidden="true"><span style={{ width: percent(count / total) }} /></span>
            </li>)}</ul>
          </section>)}
        </div>
      </section>)}
      <section id="willingness" className="research-section">
        <h2>Willingness to apply</h2>
        <p>Share who answered 4 or 5 on the five-point willingness scale, grouped by their views of screening. These descriptive comparisons reflect this survey sample.</p>
        <div className="research-grid">{survey.associations.map(({ title, splits }) => <section key={title} className="paper-panel survey-card">
          <h3>{title}</h3><ul>{splits.map(({ label, count, likely }) => <li key={label}>
            <div><span>{label}</span><strong>{count >= 10 ? percent(likely / count) + " (" + likely + "/" + count + ")" : "Small group (n=" + count + ")"}</strong></div>
            {count >= 10 && <span className="survey-track" aria-hidden="true"><span style={{ width: percent(likely / count) }} /></span>}
          </li>)}</ul>
        </section>)}</div>
      </section>
      <section className="paper-panel research-method">
        <h2>About the study</h2>
        <p>Phase I proposed studying how perceived transparency and bias relate to fairness, trust, and willingness to participate in AI-assisted hiring. Phase II surveyed respondents with a Google Forms questionnaire. Percentages use the number of answers to each question. Optional comments are excluded. The survey supports descriptive comparisons for this sample.</p>
      </section>
    </> : <section className="paper-panel"><h2>Survey results unavailable</h2>
      <p>{error ? "The server could not read the Phase II survey file." : "This installation does not have the Phase II survey file."}</p></section>}
  </main>;
}
