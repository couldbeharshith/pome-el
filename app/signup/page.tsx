import Link from "next/link";
import { redirect } from "next/navigation";
import { accountPath,currentSession } from "../../lib/session";
import { ActionForm } from "../forms";
import { signup } from "../actions";

export default async function SignupPage() {
  const session=await currentSession();
  if(session) redirect(accountPath(session.role));
  return <main id="main-content" className="main sign-in"><div className="intro"><div><p className="section-label">Applicant portal</p><h1>Create an applicant account</h1>
    <p className="role">Save your résumé and qualifications once, then apply directly from your dashboard.</p></div></div>
    <section className="paper-panel"><ActionForm action={signup} label="Create account">
      <label>Full name<input required name="name" autoComplete="name" maxLength={120}/></label>
      <label>Email<input required type="email" name="email" autoComplete="email" maxLength={254}/></label>
      <label>Password (12 characters minimum)<input required type="password" name="password" autoComplete="new-password" minLength={12} maxLength={200}/></label>
    </ActionForm><p>Already registered? <Link className="group-link" href="/sign-in?view=applicant">Sign in</Link></p></section>
  </main>;
}
