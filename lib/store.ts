import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import type { ProfileData } from "./profile";
import type { AuditResult } from "./audit";
import type { AuditStage, DimensionId } from "./rounds";

export type AccountRole = "employer" | "applicant";
export type Account = { id: string; role: AccountRole; email: string; name: string; company_id: string | null };
export type Session = Account & { peer_id: string | null; company: string | null };
export type SavedRound = {
  id: string; name: string; role: string; date: string; created: string; status: "Open" | "In review" | "Resolved";
  notes: string; synthetic: number; audit: AuditResult; enabled: DimensionId[]; stages: Record<string, AuditResult>;
};
export type RoundListItem = Pick<SavedRound, "id" | "name" | "role" | "date" | "status" | "synthetic">;
export type Application = {
  id: string; reference: string; role: string; company: string; email: string; stage: AuditStage;
  outcome: "In progress" | "Rejected" | "Offer" | "Hired" | "Withdrawn";
  applied: string; updated: string; reason: string; criterion: string; ai: string; review_allowed: number;
};
export type Review = { id: string; message: string; created: string; response: string; responded: string | null };
export type StageEvent = Pick<Application, "stage" | "outcome"> & { date: string };
export type ApplicationInput = Pick<Application, "reference" | "role" | "email" | "stage" | "outcome" | "reason" | "criterion" | "ai" | "review_allowed">;

const sessionDays = 30;
const now = () => new Date().toISOString();
const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
let database: DatabaseSync | undefined;

function db() {
  if (database) return database;
  const path = resolve(/* turbopackIgnore: true */ process.env.FAIRHIRE_DB_PATH ?? ".fairhire/fairhire.sqlite");
  mkdirSync(dirname(path), { recursive: true });
  const connection = new DatabaseSync(path);
  connection.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS companies (id TEXT PRIMARY KEY, name TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL, role TEXT NOT NULL,
      company_id TEXT REFERENCES companies(id), password TEXT
    );
    CREATE TABLE IF NOT EXISTS demo_login_peers (
      account_id TEXT PRIMARY KEY REFERENCES accounts(id), peer_id TEXT NOT NULL REFERENCES accounts(id)
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id),
      peer_id TEXT REFERENCES accounts(id), expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS rounds (
      id TEXT PRIMARY KEY, company_id TEXT NOT NULL REFERENCES companies(id), name TEXT NOT NULL, role TEXT NOT NULL,
      date TEXT NOT NULL, created TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Open', notes TEXT NOT NULL DEFAULT '',
      synthetic INTEGER NOT NULL, audit TEXT NOT NULL, enabled TEXT NOT NULL, stages TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS applications (
      id TEXT PRIMARY KEY, reference TEXT NOT NULL, company_id TEXT NOT NULL REFERENCES companies(id),
      email TEXT NOT NULL COLLATE NOCASE, role TEXT NOT NULL, stage TEXT NOT NULL, outcome TEXT NOT NULL,
      applied TEXT NOT NULL, updated TEXT NOT NULL, reason TEXT NOT NULL, criterion TEXT NOT NULL, ai TEXT NOT NULL,
      review_allowed INTEGER NOT NULL, UNIQUE(company_id, reference)
    );
    CREATE TABLE IF NOT EXISTS stage_events (
      id INTEGER PRIMARY KEY, application_id TEXT NOT NULL REFERENCES applications(id),
      stage TEXT NOT NULL, outcome TEXT NOT NULL, date TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY, application_id TEXT NOT NULL UNIQUE REFERENCES applications(id),
      message TEXT NOT NULL, created TEXT NOT NULL, response TEXT NOT NULL DEFAULT '', responded TEXT
    );
    CREATE INDEX IF NOT EXISTS rounds_company ON rounds(company_id, date);
    CREATE INDEX IF NOT EXISTS applications_email ON applications(email);
    CREATE TABLE IF NOT EXISTS deployment_company (singleton INTEGER PRIMARY KEY CHECK(singleton=1), company_id TEXT NOT NULL REFERENCES companies(id));
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY, company_id TEXT NOT NULL REFERENCES companies(id), title TEXT NOT NULL,
      location TEXT NOT NULL, description TEXT NOT NULL, criteria TEXT NOT NULL, status TEXT NOT NULL, created TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS public_signups (account_id TEXT PRIMARY KEY REFERENCES accounts(id));
    CREATE TABLE IF NOT EXISTS resumes (id TEXT PRIMARY KEY, content BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS profiles (account_id TEXT PRIMARY KEY REFERENCES accounts(id), details TEXT NOT NULL, resume_id TEXT NOT NULL REFERENCES resumes(id));
    CREATE TABLE IF NOT EXISTS application_profiles (application_id TEXT PRIMARY KEY REFERENCES applications(id), details TEXT NOT NULL, resume_id TEXT NOT NULL REFERENCES resumes(id));
    CREATE TABLE IF NOT EXISTS submissions (
      application_id TEXT PRIMARY KEY REFERENCES applications(id), job_id TEXT NOT NULL REFERENCES jobs(id),
      applicant_id TEXT NOT NULL REFERENCES accounts(id), statement TEXT NOT NULL, UNIQUE(job_id, applicant_id)
    );
    CREATE INDEX IF NOT EXISTS stage_events_application ON stage_events(application_id);
  `);
  database = connection;
  return connection;
}

function transaction<T>(work: () => T) {
  const store = db();
  store.exec("BEGIN IMMEDIATE");
  try {
    const value = work();
    store.exec("COMMIT");
    return value;
  } catch (error) {
    store.exec("ROLLBACK");
    throw error;
  }
}

function company(name: string) {
  const id = randomUUID();
  db().prepare("INSERT INTO companies VALUES (?, ?)").run(id, name);
  return id;
}

function account(email: string, name: string, role: AccountRole, companyId: string | null, password: string | null) {
  const id = randomUUID();
  db().prepare("INSERT INTO accounts VALUES (?, ?, ?, ?, ?, ?)").run(id, email, name, role, companyId, password);
  return id;
}

function passwordHash(password: string, salt: string) {
  return scryptSync(password, salt, 64);
}

export function provisionAccount(input: { email: string; name: string; password: string; role: AccountRole; company?: string; companyId?: string }) {
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || /@demo\.fairhire\.test$/.test(email) ||
      !input.name.trim() || input.password.length < 12 || input.password.length > 200) {
    throw new Error("Provide a valid email, display name, and a password of 12 to 200 characters.");
  }
  if (input.role === "employer" && !input.company && !input.companyId) throw new Error("Provide a company name or an existing company ID.");
  const salt = randomBytes(16).toString("hex");
  const password = salt + ":" + passwordHash(input.password, salt).toString("hex");
  return transaction(() => {
    const installed = deploymentCompany();
    if (installed && input.role === "employer" && ((input.companyId && installed.id !== input.companyId) ||
        (input.company && installed.name !== input.company.trim()))) throw new Error("This installation already has a company.");
    const companyId = installed?.id ?? (input.role === "employer" ? input.companyId ?? company(input.company!.trim()) : null);
    if (companyId && !installed) db().prepare("INSERT INTO deployment_company VALUES (1, ?)").run(companyId);
    const id = account(email, input.name.trim(), input.role, companyId, password);
    return { id, companyId };
  });
}

function newSession(id: string, peer: string | null = null) {
  const token = randomBytes(32).toString("hex");
  const time = Date.now();
  db().prepare("DELETE FROM sessions WHERE expires <= ?").run(time);
  db().prepare("INSERT INTO sessions VALUES (?, ?, ?, ?)").run(tokenHash(token), id, peer, time + sessionDays * 86400000);
  return token;
}

export function authenticate(email: string, password: string) {
  const entry = db().prepare("SELECT id, password FROM accounts WHERE email = ?").get(email) as
    { id: string; password: string | null } | undefined;
  const [salt, digest] = entry?.password?.split(":") ?? ["0".repeat(32), "0".repeat(128)];
  const match = timingSafeEqual(passwordHash(password, salt), Buffer.from(digest, "hex"));
  if (!match || !entry?.password) return null;
  const peer = db().prepare("SELECT peer_id FROM demo_login_peers WHERE account_id = ?").get(entry.id);
  if (peer && process.env.FAIRHIRE_DISABLE_DEMO === "1") return null;
  return newSession(entry.id, peer ? String(peer.peer_id) : null);
}

export function readSession(token: string) {
  const session = db().prepare(`
    SELECT accounts.id, accounts.email, accounts.name, accounts.role, accounts.company_id, peer_id, companies.name AS company
    FROM sessions JOIN accounts ON accounts.id = account_id LEFT JOIN companies ON companies.id = company_id
    WHERE token = ? AND expires > ?
  `).get(tokenHash(token), Date.now()) as Session | undefined;
  if (session?.role === "applicant" && !session.company_id) {
    const peer = session.peer_id ?? db().prepare("SELECT peer_id FROM demo_login_peers WHERE account_id=?").get(session.id)?.peer_id;
    const owner = peer ? db().prepare("SELECT companies.id, companies.name FROM accounts JOIN companies ON companies.id=accounts.company_id WHERE accounts.id=?").get(peer) : deploymentCompany();
    if (owner) { session.company_id = String(owner.id); session.company = String(owner.name); }
  }
  return session;
}

function deploymentCompany(): { id: string; name: string } | undefined {
  const selected = db().prepare("SELECT companies.* FROM deployment_company JOIN companies ON companies.id=company_id").get();
  if (selected) return { id: String(selected.id), name: String(selected.name) };
  const legacy = db().prepare(`SELECT DISTINCT companies.* FROM companies JOIN accounts ON company_id=companies.id
    WHERE accounts.role='employer' AND accounts.password IS NOT NULL AND accounts.id NOT IN (SELECT account_id FROM demo_login_peers)`).all();
  if (legacy.length > 1) throw new Error("Select the company for this legacy database in deployment_company before continuing.");
  return legacy[0] && { id: String(legacy[0].id), name: String(legacy[0].name) };
}

export function demoRecipient(session: Session) {
  if (!session.peer_id || session.role !== "employer") return undefined;
  return db().prepare("SELECT email FROM accounts WHERE id = ? AND role = 'applicant'").get(session.peer_id)?.email as string | undefined;
}

export function endSession(token: string) {
  db().prepare("DELETE FROM sessions WHERE token = ?").run(tokenHash(token));
}

export function switchDemoRole(token: string) {
  const session = readSession(token);
  if (!session?.peer_id) return;
  const changed = db().prepare("UPDATE sessions SET account_id = ?, peer_id = ? WHERE token = ? AND account_id = ?")
    .run(session.peer_id, session.id, tokenHash(token), session.id);
  if (!changed.changes) return;
  return session.role === "employer" ? "applicant" : "employer";
}

export type RoundInput = {
  name: string; role: string; date: string; audit: AuditResult; enabled: DimensionId[];
  stages: Record<string, AuditResult>; synthetic?: boolean;
};

export function saveRound(companyId: string, input: RoundInput) {
  const id = randomUUID();
  db().prepare(`
    INSERT INTO rounds (id, company_id, name, role, date, created, synthetic, audit, enabled, stages)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, companyId, input.name, input.role, input.date, now(), Number(input.synthetic === true),
    JSON.stringify(input.audit), JSON.stringify(input.enabled), JSON.stringify(input.stages));
  return id;
}

export function listRounds(companyId: string) {
  return db().prepare("SELECT id, name, role, date, status, synthetic FROM rounds WHERE company_id = ? ORDER BY date DESC, created DESC")
    .all(companyId) as RoundListItem[];
}

export function getRound(companyId: string, id: string): SavedRound | undefined {
  const row = db().prepare("SELECT * FROM rounds WHERE company_id = ? AND id = ?").get(companyId, id) as
    (Omit<SavedRound, "audit" | "enabled" | "stages"> & { audit: string; enabled: string; stages: string }) | undefined;
  return row && { ...row, audit: JSON.parse(row.audit), enabled: JSON.parse(row.enabled), stages: JSON.parse(row.stages) };
}

export function saveRoundNotes(companyId: string, id: string, status: SavedRound["status"], notes: string) {
  return db().prepare("UPDATE rounds SET status = ?, notes = ? WHERE company_id = ? AND id = ?")
    .run(status, notes, companyId, id).changes > 0;
}

const ownedSubmission = `(NOT EXISTS (SELECT 1 FROM public_signups JOIN accounts ON accounts.id=account_id WHERE accounts.email=applications.email)
  OR EXISTS (SELECT 1 FROM submissions JOIN accounts ON accounts.id=applicant_id WHERE application_id=applications.id AND accounts.email=applications.email))`;
const applicationFields = `
  applications.id, reference, role, companies.name AS company, email, stage, outcome,
  applied, updated, reason, criterion, ai, review_allowed
`;

export function listApplications(scope: { companyId: string; email?: string }) {


  return db().prepare(`
    SELECT ${applicationFields} FROM applications JOIN companies ON companies.id = company_id
    WHERE company_id = ? AND (? IS NULL OR (email = ? AND ${ownedSubmission})) ORDER BY updated DESC, applications.id
  `).all(scope.companyId, scope.email ?? null, scope.email ?? null) as Application[];
}

export function getApplication(scope: { companyId: string; email?: string }, id: string) {


  const row = db().prepare(`
    SELECT ${applicationFields} FROM applications JOIN companies ON companies.id = company_id
    WHERE company_id = ? AND (? IS NULL OR (email = ? AND ${ownedSubmission})) AND applications.id = ?
  `).get(scope.companyId, scope.email ?? null, scope.email ?? null, id) as Application | undefined;
  if (!row) return;
  const timeline = db().prepare("SELECT stage, outcome, date FROM stage_events WHERE application_id = ? ORDER BY id").all(id) as StageEvent[];
  const review = db().prepare("SELECT id, message, created, response, responded FROM reviews WHERE application_id = ?")
    .get(id) as Review | undefined;
  return { ...row, timeline, review };
}

export function saveApplication(companyId: string, input: ApplicationInput, id?: string, date = now()) {
  const applicationId = id ?? randomUUID();
  return transaction(() => {
    if (!id) {
      db().prepare("INSERT INTO applications VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(applicationId, input.reference, companyId, input.email, input.role, input.stage, input.outcome,
          date, date, input.reason, input.criterion, input.ai, input.review_allowed);
      addStageEvent(applicationId, input.stage, input.outcome, date);
      return applicationId;
    }
    const previous = getApplication({ companyId }, id);
    if (!previous) return;
    db().prepare(`
      UPDATE applications SET role = ?, stage = ?, outcome = ?, updated = ?, reason = ?, criterion = ?, ai = ?, review_allowed = ?
      WHERE id = ? AND company_id = ?
    `).run(input.role, input.stage, input.outcome, date, input.reason, input.criterion, input.ai, input.review_allowed, id, companyId);
    if (previous.stage !== input.stage || previous.outcome !== input.outcome) addStageEvent(id, input.stage, input.outcome, date);
    return applicationId;
  });
}

function addStageEvent(id: string, stage: AuditStage, outcome: Application["outcome"], date: string) {
  db().prepare("INSERT INTO stage_events (application_id, stage, outcome, date) VALUES (?, ?, ?, ?)").run(id, stage, outcome, date);
}

export function requestReview(companyId: string, email: string, applicationId: string, message: string) {
  return db().prepare(`
    INSERT INTO reviews (id, application_id, message, created)
    SELECT ?, id, ?, ? FROM applications WHERE id = ? AND company_id = ? AND email = ? AND  AND review_allowed = 1 AND outcome = 'Rejected'
    ON CONFLICT (application_id) DO NOTHING
  `).run(randomUUID(), message, now(), applicationId, companyId, email).changes > 0;
}

export function respondToReview(companyId: string, applicationId: string, response: string) {
  return db().prepare(`
    UPDATE reviews SET response = ?, responded = ?
    WHERE application_id IN (SELECT id FROM applications WHERE id = ? AND company_id = ?) AND responded IS NULL
  `).run(response, now(), applicationId, companyId).changes > 0;
}

export function createDemo(rounds: RoundInput[], role: AccountRole) {
  const demo = transaction(() => {
    const key = randomUUID();
    const companyId = company("Meridian Logistics");
    const email = key + "@demo.fairhire.test";
    const applicantId = account(email, "Ananya Rao", "applicant", null, null);
    const employerId = account("hr-" + email, "Aarav Mehta", "employer", companyId, null);
    for (const round of rounds) saveRound(companyId, round);
    return { email, companyId, applicantId, employerId };
  });
  const base = { email: demo.email, reason: "", criterion: "", ai: "", review_allowed: 0 };
  const primary = { ...base, role: "Operations Management Associate", reference: "FH-2405" };
  const id = saveApplication(demo.companyId, { ...primary, stage: "Application", outcome: "In progress" }, undefined, "2026-10-03T09:00:00Z")!;
  saveApplication(demo.companyId, { ...primary, stage: "Work sample", outcome: "In progress" }, id, "2026-10-08T09:00:00Z");
  saveApplication(demo.companyId, {
    ...primary, stage: "Work sample", outcome: "Rejected", review_allowed: 1,
    criterion: "Inventory planning and staffing assumptions",
    reason: "Your work sample met the inventory planning criterion. The reviewer recorded that the staffing plan omitted weekend coverage, which was required to advance.",
    ai: "An AI tool summarized the work sample for the recruiter. A recruiter reviewed the original submission and recorded the decision.",
  }, id, "2026-10-12T09:00:00Z");
  saveApplication(demo.companyId, { ...base, reference: "FH-2511", role: "Management Trainee", stage: "Interview", outcome: "In progress" }, undefined, "2026-10-18T09:00:00Z");
  saveApplication(demo.companyId, { ...base, reference: "FH-2512", role: "Business Operations Analyst", stage: "Screening", outcome: "Rejected" }, undefined, "2026-10-06T09:00:00Z");
  return role === "applicant" ? newSession(demo.applicantId, demo.employerId) : newSession(demo.employerId, demo.applicantId);
}


export type Job = { id: string; title: string; location: string; description: string; criteria: string; status: "Draft" | "Published" | "Closed"; applicants: number };
export type JobDetails = Pick<Job, "title" | "location" | "description" | "criteria">;

export function companyJobs(companyId: string, publicOnly = false) {
  return db().prepare(`SELECT jobs.*, (SELECT COUNT(*) FROM submissions WHERE job_id=jobs.id) AS applicants
    FROM jobs WHERE company_id=? AND (?=0 OR status='Published') ORDER BY created DESC`).all(companyId, Number(publicOnly)) as Job[];
}

export function writeJob(companyId: string, details: JobDetails, publish: boolean, id?: string) {
  const status = publish ? "Published" : "Draft";
  if (id) return db().prepare("UPDATE jobs SET title=?,location=?,description=?,criteria=?,status=? WHERE id=? AND company_id=? AND status='Draft'")
    .run(details.title,details.location,details.description,details.criteria,status,id,companyId).changes > 0;
  db().prepare("INSERT INTO jobs VALUES (?,?,?,?,?,?,?,?)").run(randomUUID(),companyId,details.title,details.location,details.description,details.criteria,status,now());
  return true;
}

export function closeJob(companyId: string, id: string) {
  return db().prepare("UPDATE jobs SET status='Closed' WHERE company_id=? AND id=? AND status='Published'").run(companyId,id).changes > 0;
}

export function submissionsFor(session: Session) {
  return db().prepare(`SELECT application_id, job_id, statement, accounts.name AS name, accounts.email AS email
    FROM submissions JOIN jobs ON job_id=jobs.id JOIN accounts ON applicant_id=accounts.id
    WHERE jobs.company_id=? AND (?='employer' OR applicant_id=?)`).all(session.company_id,session.role,session.id) as {
      application_id: string; job_id: string; statement: string; name: string; email: string
    }[];
}

export function applyForJob(session: Session, jobId: string) {
  return transaction(() => {
    const job = db().prepare("SELECT title FROM jobs WHERE id=? AND company_id=? AND status='Published'").get(jobId,session.company_id);
    if (!job || session.role !== "applicant") return;
    const prior = db().prepare("SELECT application_id FROM submissions WHERE job_id=? AND applicant_id=?").get(jobId,session.id);
    if (prior) return String(prior.application_id);
    const profile = getProfile(session.id);
    if (!profile) return;
    const id = randomUUID();
    const date = now();
    db().prepare("INSERT INTO applications VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)").run(id,"FH-"+id,session.company_id,session.email,
      job.title,"Application","In progress",date,date,"","","",0);
    db().prepare("INSERT INTO submissions VALUES (?,?,?,?)").run(id,jobId,session.id,profile.experience);
    db().prepare("INSERT INTO application_profiles SELECT ?,details,resume_id FROM profiles WHERE account_id=?").run(id,session.id);
    addStageEvent(id,"Application","In progress",date);
    return id;
  });
}

export function applicantDecision(session: Session, id: string, choice: string) {
  return transaction(() => {
    const row = db().prepare(`SELECT stage,outcome FROM applications WHERE id=? AND company_id=? AND email=? AND ${ownedSubmission}`).get(id,session.company_id,session.email);
    if (!row || session.role !== "applicant") return false;
    const accepts = choice === "accept";
    if (accepts ? row.outcome !== "Offer" : choice !== "withdraw" || !["In progress","Offer"].includes(String(row.outcome))) return false;
    const stage = accepts ? "Hired" : row.stage as AuditStage;
    const outcome = accepts ? "Hired" : "Withdrawn";
    const date = now();
    db().prepare("UPDATE applications SET stage=?,outcome=?,updated=?,review_allowed=0 WHERE id=?").run(stage,outcome,date,id);
    addStageEvent(id,stage,outcome,date);
    return true;
  });
}




export function registerApplicant(email: string, name: string, password: string) {
  const salt = randomBytes(16).toString("hex");
  const digest = salt + ":" + passwordHash(password,salt).toString("hex");
  return transaction(() => {
    const companyId = deploymentCompany()?.id ?? (process.env.FAIRHIRE_DISABLE_DEMO !== "1" ?
      db().prepare("SELECT company_id FROM accounts JOIN demo_login_peers ON account_id=accounts.id WHERE email='hr@demo.test'").get()?.company_id : null);
    if (!companyId) throw new Error("Company setup is required before registration.");
    const id = account(email,name,"applicant",String(companyId),digest);
    db().prepare("INSERT INTO public_signups VALUES (?)").run(id);
    return newSession(id);
  });
}

export function getProfile(accountId: string): ProfileData | undefined {
  const row = db().prepare("SELECT details FROM profiles WHERE account_id=?").get(accountId);
  return row && JSON.parse(String(row.details));
}

export function saveProfile(accountId: string, profile: ProfileData, pdf?: Buffer) {
  return transaction(() => {
    const previous = db().prepare("SELECT resume_id FROM profiles WHERE account_id=?").get(accountId);
    const resume = pdf ? randomUUID() : previous?.resume_id;
    if (!resume) return false;
    if (pdf) db().prepare("INSERT INTO resumes VALUES (?,?)").run(resume,pdf);
    db().prepare("INSERT INTO profiles VALUES (?,?,?) ON CONFLICT(account_id) DO UPDATE SET details=excluded.details,resume_id=excluded.resume_id")
      .run(accountId,JSON.stringify(profile),resume);
    db().prepare("UPDATE accounts SET name=? WHERE id=?").run(profile.name,accountId);
    if (pdf && previous) db().prepare("DELETE FROM resumes WHERE id=? AND id NOT IN (SELECT resume_id FROM application_profiles)").run(previous.resume_id);
    return true;
  });
}

export function submittedProfile(companyId: string, applicationId: string): ProfileData | undefined {
  const row = db().prepare("SELECT details FROM application_profiles JOIN applications ON applications.id=application_id WHERE company_id=? AND application_id=?").get(companyId,applicationId);
  return row && JSON.parse(String(row.details));
}

export function readResume(session: Session, applicationId: string | null) {
  const row = session.role === "applicant" && !applicationId ?
    db().prepare("SELECT content FROM resumes JOIN profiles ON resume_id=resumes.id WHERE account_id=?").get(session.id) :
    session.role === "employer" && applicationId ?
    db().prepare("SELECT content FROM resumes JOIN application_profiles ON resume_id=resumes.id JOIN applications ON application_id=applications.id WHERE application_id=? AND company_id=?").get(applicationId,session.company_id) : undefined;
  return row?.content as Uint8Array | undefined;
}

