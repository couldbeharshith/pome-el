"use server";

import { profileFields, type ProfileData } from "../lib/profile";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { runAudit } from "../lib/audit";
import { loadRound } from "../lib/fixtures";
import { maxCsvBytes, parseAuditUpload, stagePopulation, stagesFor } from "../lib/import-round";
import { auditStages, dimensions, role } from "../lib/rounds";
import { accountPath, currentSession, requireAccount, sessionCookie } from "../lib/session";
import {
  registerApplicant, saveProfile, authenticate, createDemo, demoRecipient, endSession, getApplication, requestReview, respondToReview,
  saveApplication, saveRound, saveRoundNotes, switchDemoRole, type Application, type RoundInput, type SavedRound,
} from "../lib/store";

export type FormState = { error?: string; message?: string };
const field = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const isDate = (value: string) => {
  const time = new Date(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(time.getTime()) && time.toISOString().slice(0, 10) === value;
};

async function signInWithToken(token: string) {
  const jar = await cookies();
  const previous = jar.get(sessionCookie)?.value;
  if (previous) endSession(previous);
  jar.set(sessionCookie, token, {
    httpOnly: true, secure: process.env.FAIRHIRE_COOKIE_SECURE !== "0" && process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/", maxAge: 30 * 86400,
  });
}

export async function signIn(_previous: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || email.length > 254 || !password || password.length > 200) return { error: "Enter a valid email and password." };
  const token = authenticate(email, password);
  if (!token) return { error: "That email and password could not be verified." };
  await signInWithToken(token);
  const session = await currentSession();
  redirect(accountPath(session!.role));
}

let demoRounds: Promise<RoundInput[]> | undefined;
function demoData() {
  const examples = [
    { id: "intersection", name: "Autumn management intake", date: "2026-10-16" },
    { id: "control", name: "Spring management intake", date: "2026-04-24" },
  ] as const;
  return Promise.all(examples.map(async ({ id, name, date }) => {
    const applicants = await loadRound(id);
    const enabled = dimensions.filter(({ id }) => id !== "race").map(({ id }) => id);
    return {
      name, date, role, enabled, synthetic: true, audit: runAudit(applicants, enabled),
      stages: Object.fromEntries(stagesFor(applicants).map((stage) => [stage, runAudit(stagePopulation(applicants, stage), enabled, true)])),
    };
  }));
}

export async function startDemo(form: FormData) {
  const view = field(form, "view") === "applicant" ? "applicant" : "employer";
  const session = await currentSession();
  if (session) redirect(accountPath(session.role));
  if (process.env.FAIRHIRE_DISABLE_DEMO === "1") redirect("/sign-in?view=" + view);
  demoRounds ??= demoData().catch((error) => { demoRounds = undefined; throw error; });
  await signInWithToken(createDemo(await demoRounds, view));
  redirect(accountPath(view));
}

export async function switchView() {
  const token = (await cookies()).get(sessionCookie)?.value;
  const role = token && switchDemoRole(token);
  if (role) redirect(accountPath(role));
  redirect("/");
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(sessionCookie)?.value;
  if (token) endSession(token);
  jar.delete(sessionCookie);
  redirect("/");
}

export async function importRound(_previous: FormState, form: FormData): Promise<FormState> {
  const session = await requireAccount("employer");
  const name = field(form, "name");
  const role = field(form, "role");
  const date = field(form, "date");
  const pool = form.get("applicants");
  const hires = form.get("hires");
  if (!name || name.length > 100 || !role || role.length > 120 || !isDate(date)) {
    return { error: "Enter a round name, role, and valid closing date." };
  }
  if (!(pool instanceof File) || !(hires instanceof File) || !pool.size || !hires.size ||
      pool.size > maxCsvBytes || hires.size > maxCsvBytes) {
    return { error: "Choose two CSV files, each no larger than 4 MB." };
  }
  const enabled = dimensions.filter(({ id }) => form.getAll("dimensions").includes(id)).map(({ id }) => id);
  let input: ReturnType<typeof parseAuditUpload>;
  try {
    input = parseAuditUpload(await pool.text(), await hires.text(), role, enabled);
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Check the audit inputs and try again." };
  }
  const { applicants } = input;
  const audit = runAudit(applicants, input.enabled, true);
  const stages = Object.fromEntries(stagesFor(applicants).map((stage) =>
    [stage, runAudit(stagePopulation(applicants, stage), input.enabled, true)]));
  const id = saveRound(session.company_id!, { name, role, date, enabled: input.enabled, audit, stages, synthetic: Boolean(session.peer_id) });
  revalidatePath("/workspace");
  redirect("/workspace?round=" + id);
}

export async function updateInvestigation(id: string, _previous: FormState, form: FormData): Promise<FormState> {
  const session = await requireAccount("employer");
  const status = field(form, "status") as SavedRound["status"];
  const notes = field(form, "notes");
  if (!["Open", "In review", "Resolved"].includes(status) || notes.length > 6000) {
    return { error: "Choose a valid status and keep notes under 6,000 characters." };
  }
  if (!saveRoundNotes(session.company_id!, id, status, notes)) return { error: "This hiring round is unavailable." };
  revalidatePath("/workspace");
  return { message: "Investigation saved." };
}

const outcomes = ["In progress", "Rejected", "Offer", "Hired", "Withdrawn"] as const;
export async function publishApplication(id: string | undefined, _previous: FormState, form: FormData): Promise<FormState> {
  const session = await requireAccount("employer");
  const previous = id ? getApplication({ companyId: session.company_id! }, id) : undefined;
  if (id && !previous) return { error: "This application is unavailable." };
  const email = previous?.email ?? (session.peer_id ? demoRecipient(session) ?? "" : field(form, "email").toLowerCase());
  const reference = previous?.reference ?? field(form, "reference");
  const role = field(form, "role");
  const stage = auditStages.find((stage) => stage === field(form, "stage"));
  const outcome = outcomes.find((outcome) => outcome === field(form, "outcome"));
  const reason = field(form, "reason");
  const criterion = field(form, "criterion");
  const ai = field(form, "ai");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !reference || reference.length > 100 ||
      !role || role.length > 120 || !stage || !outcome || reason.length > 3000 || criterion.length > 500 || ai.length > 2000) {
    return { error: "Check the required application fields and text lengths." };
  }
  if ((stage === "Hired") !== (outcome === "Hired") || (outcome === "Offer" && stage !== "Offer")) {
    return { error: "Use the matching stage for an offer or hire outcome." };
  }
  let applicationId: string | undefined;
  try {
    applicationId = saveApplication(session.company_id!, {
      email, reference, role, stage, outcome, reason, criterion, ai,
      review_allowed: Number(outcome === "Rejected" && form.has("review")),
    }, id);
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE constraint failed")) {
      return { error: "That application reference is already in use." };
    }
    throw error;
  }
  revalidatePath("/applications");
  revalidatePath("/workspace/tracking");
  if (!id && applicationId) redirect("/workspace/tracking?application=" + applicationId);
  return applicationId ? { message: "Application update published." } : { error: "This application is unavailable." };
}

export async function submitReview(id: string, _previous: FormState, form: FormData): Promise<FormState> {
  const applicant = await requireAccount("applicant");
  const message = field(form, "message");
  if (!message || message.length > 2000) return { error: "Enter a review request of up to 2,000 characters." };
  if (!requestReview(applicant.company_id ?? "", applicant.email, id, message)) return { error: "A review cannot be requested for this application." };
  revalidatePath("/applications");
  revalidatePath("/workspace/tracking");
  return { message: "Your review request was sent." };
}

export async function replyToReview(id: string, _previous: FormState, form: FormData): Promise<FormState> {
  const employer = await requireAccount("employer");
  const response = field(form, "response");
  if (!response || response.length > 3000) return { error: "Enter a response of up to 3,000 characters." };
  if (!respondToReview(employer.company_id!, id, response)) return { error: "This review is unavailable or already closed." };
  revalidatePath("/workspace/tracking");
  revalidatePath("/applications");
  return { message: "Response published to the applicant." };
}



export async function signup(_state: FormState, form: FormData): Promise<FormState> {
  const existing = await currentSession();
  if (existing) redirect(accountPath(existing.role));
  const email = field(form,"email").toLowerCase();
  const name = field(form,"name");
  const password = String(form.get("password") ?? "");
  if (!name || name.length > 120 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.endsWith("@demo.fairhire.test") || password.length < 12 || password.length > 200) {
    return {error:"Enter your name, a valid email, and a password of 12 to 200 characters."};
  }
  let token: string;
  try {
    token = registerApplicant(email,name,password);
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE")) return {error:"This email is already registered. Sign in to continue."};
    if (error instanceof Error && error.message.startsWith("Company setup")) return {error:error.message};
    throw error;
  }
  await signInWithToken(token);
  redirect("/applications/profile");
}

export async function updateProfile(_state: FormState, form: FormData): Promise<FormState> {
  const session = await requireAccount("applicant");
  const data = {} as ProfileData;
  for (const item of profileFields) {
    const value = field(form,item.key);
    if (value.length > item.max || ("required" in item && !value)) return {error:"Check the field for " + item.label + "."};
    data[item.key] = value;
  }
  if (data.age && (!/^\d{1,3}$/.test(data.age) || Number(data.age) < 1 || Number(data.age) > 120)) return {error:"Enter a valid age in years."};
  const file = form.get("resume");
  let pdf: Buffer | undefined;
  if (file instanceof File && file.size) {
    if (file.size > 5*1024*1024) return {error:"Choose a résumé PDF of 5 MB or less."};
    pdf = Buffer.from(await file.arrayBuffer());
    if (!pdf.subarray(0,5).equals(Buffer.from("%PDF-")) || !pdf.subarray(-1024).includes(Buffer.from("%%EOF"))) {
      return {error:"Upload a PDF document with a valid PDF header and ending."};
    }
  }
  if (!saveProfile(session.id,data,pdf)) return {error:"Upload your résumé PDF to complete your profile."};
  revalidatePath("/applications");
  revalidatePath("/applications/profile");
  redirect("/applications");
}
