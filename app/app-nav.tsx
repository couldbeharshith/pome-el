import Link from "next/link";
import { BriefcaseBusiness, ChartNoAxesColumnIncreasing, ScanLine, FlaskConical } from "lucide-react";
import { currentSession } from "../lib/session";
import { signOut, switchView } from "./actions";

export default async function AppNav() {
  const session = await currentSession();
  return <header className="masthead">
    <Link className="brand" href="/"><span className="brand-icon"><ScanLine size={19} /></span>
      <strong>FairHire<span> Analytics</span></strong>
    </Link>
    <nav className="product-nav" aria-label="Main navigation">
      <Link href="/"><ChartNoAxesColumnIncreasing size={16} /> Audit demo</Link>
      <Link href={session?.role === "employer" ? "/workspace" : "/sign-in?view=employer"}><BriefcaseBusiness size={16} /> Employer</Link>
      <Link href={session?.role === "applicant" ? "/applications" : "/sign-in?view=applicant"}><ScanLine size={16} /> Applicant</Link>
      <Link href="/research"><FlaskConical size={16} /> Research</Link>
    </nav>
    <div className="nav-account">
      {session?.peer_id && <form action={switchView}><button className="nav-button" type="submit">
        Switch to {session.role === "employer" ? "applicant" : "employer"}
      </button></form>}
      {session ? <form action={signOut}><button className="nav-button" type="submit">Sign out</button></form>
        : <Link className="nav-button" href="/sign-in">Sign in</Link>}
    </div>
  </header>;
}
