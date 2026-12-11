import Link from "next/link";
import { requireAccount } from "../../../lib/session";
import { getProfile } from "../../../lib/store";
import { profileFields } from "../../../lib/profile";
import { updateProfile } from "../../actions";
import { ActionForm } from "../../forms";

export default async function ProfilePage() {
  const user=await requireAccount("applicant");
  const profile=getProfile(user.id);
  return <main className="main portal" id="main-content"><div className="intro"><div><p className="section-label">{user.company} · {user.email}</p>
    <h1>Applicant profile</h1><p className="role">Apply shares your saved profile and résumé with the hiring team. Edits apply to future submissions.</p></div>
    <Link className="secondary-button" href="/applications">My applications</Link></div>
    <section className="paper-panel"><ActionForm action={updateProfile} label="Save profile">
      <h2>Résumé</h2>{profile && <a className="group-link" href="/resume">Download current résumé</a>}
      <label>{profile ? "Replace résumé (optional)" : "Résumé PDF (required)"}<input name="resume" type="file" accept=".pdf,application/pdf" required={!profile}/></label>
      <p>Maximum file size 5 MB. For your first job, coursework and volunteering can count as relevant experience.</p>
      <h2>Personal and professional details</h2>
      <div className="form-grid">{profileFields.map(item=>{
        const attrs={name:item.key,defaultValue:profile?.[item.key] ?? (item.key==="name" ? user.name : ""),maxLength:item.max,required:"required" in item};
        return <label key={item.key}>{item.label}{"required" in item && " *"}{"multiline" in item ?
          <textarea {...attrs} rows={3}/> : <input {...attrs} type={item.key==="age" ? "number" : item.key==="phone" ? "tel" : "text"} min={item.key==="age" ? 1 : undefined} max={item.key==="age" ? 120 : undefined}/>}</label>;
      })}</div>
    </ActionForm></section>
  </main>;
}
