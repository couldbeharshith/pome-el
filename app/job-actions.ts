"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAccount } from "../lib/session";
import { getProfile, applyForJob, writeJob, closeJob, applicantDecision } from "../lib/store";
import type { FormState } from "./actions";

function refresh() {
  for (const path of ["/workspace/roles","/workspace/tracking","/applications"]) revalidatePath(path);
}

export async function savePosting(id: string | undefined, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireAccount("employer");
  const field = (key: string) => String(form.get(key) ?? "").trim();
  const details = { title: field("title"), location: field("location"), description: field("description"), criteria: field("criteria") };
  if (!details.title || details.title.length > 120 || !details.location || details.location.length > 160 ||
      !details.description || details.description.length > 5000 || !details.criteria || details.criteria.length > 3000) return { error: "Complete all role details within the field limits." };
  const publish = field("status") === "Published";
  if (!writeJob(user.company_id!, details, publish, id)) return {error:"This draft is no longer available."};
  refresh();
  redirect("/workspace/roles?done=" + (publish ? "published" : "saved"));
}
export async function closePosting(id: string, _: FormState): Promise<FormState> {
  const user = await requireAccount("employer");
  if (!closeJob(user.company_id!,id)) return {error:"Role already closed or unavailable."};
  refresh();
  return {message:"Role closed."};
}
export async function apply(id: string, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireAccount("applicant");
  if (!getProfile(user.id)) redirect("/applications/profile");
  const application = applyForJob(user,id);
  if (!application) return {error:"This role is no longer accepting applications."};
  refresh();
  redirect("/applications?application="+application);
}
export async function decide(id: string, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireAccount("applicant");
  if (!applicantDecision(user,id,String(form.get("choice")))) return {error:"This option is no longer available."};
  refresh();
  return {message:"Application updated."};
}

