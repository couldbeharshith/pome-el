import { BriefcaseBusiness, CircleUserRound, FlaskConical } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { accountPath, currentSession } from "../../lib/session";
import { signIn, startDemo, switchView } from "../actions";
import { ActionForm } from "../forms";

export const metadata = { title: "Sign in" };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const view = (await searchParams).view === "applicant" ? "applicant" : "employer";
  const session = await currentSession();
  if (session?.role === view || (session && !session.peer_id)) redirect(accountPath(session.role));
  const Icon = view === "employer" ? BriefcaseBusiness : CircleUserRound;
  return <main id="main-content" className="main sign-in">
    <div className="intro"><div>
      <p className="section-label"><Icon size={17} /> {view === "employer" ? "Employer workspace" : "Applicant portal"}</p>
      <h1>{view === "employer" ? "Review your hiring rounds." : "Follow your applications."}</h1>
      <p className="role">{view === "employer" ? "Import hiring data, examine selection patterns, and keep a record of follow-up." :
        "See your current stage, recorded decision reasons, and any review options."}</p>
    </div></div>
    {session ? <div className="paper-panel">
      <h2>Switch demo view</h2>
      <p>Continue in the same synthetic workspace as the {view}.</p>
      <form action={switchView}><button className="visualize" type="submit">Switch to {view}</button></form>
    </div> : <div className="sign-in-grid">
      <section className="paper-panel">
        <h2>Sign in</h2>{view === "applicant" && <p>New applicant? <Link className="group-link" href="/signup">Create an account</Link></p>}
        <ActionForm action={signIn} label="Sign in">
          <label>Email<input name="email" type="email" maxLength={254} autoComplete="username" required /></label>
          <label>Password<input name="password" type="password" maxLength={200} autoComplete="current-password" required /></label>
        </ActionForm>
      </section>
      {process.env.FAIRHIRE_DISABLE_DEMO !== "1" && <section className="paper-panel demo-panel">
        <FlaskConical size={23} />
        <h2>Try the {view} demo</h2>
        <p>Open a private sample workspace with synthetic hiring records. You can switch views to see how a review moves from applicant to employer.</p>
        <form action={startDemo}>
          <input type="hidden" name="view" value={view} />
          <button type="submit" className="visualize">Open {view} demo</button>
        </form>
      </section>}
    </div>}
    <p className="sign-in-switch"><Link className="group-link" href={"/sign-in?view=" + (view === "employer" ? "applicant" : "employer")}>
      {view === "employer" ? "Go to the applicant portal" : "Go to the employer workspace"}
    </Link></p>
  </main>;
}

