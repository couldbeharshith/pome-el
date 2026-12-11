import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "csv-parse/sync";
import { applicantStages, type ApplicantProfile } from "./applicants";
import { qualificationBands, type Applicant } from "./audit";
import { fixtureFiles, role, rounds, type FixtureFile, type RoundId } from "./rounds";

export function isRound(value: string): value is RoundId {
  return rounds.some(({ id }) => id === value);
}

export function isFixtureFile(value: string): value is FixtureFile {
  return fixtureFiles.some((name) => name === value);
}

export function readFixture(round: RoundId, file: FixtureFile) {
  return readFile(join(process.cwd(), "data", "synthetic", round, file), "utf8");
}

function records(csv: string): Record<string, string>[] {
  return parse(csv, { columns: true, skip_empty_lines: true, bom: true });
}

function validateRound(applicantRecords: Record<string, string>[], hiredCsv: string): Applicant[] {
  const hireRecords = records(hiredCsv);
  const hired = new Set(hireRecords.map((row) => row.application_id));
  const all = new Set(applicantRecords.map((row) => row.application_id));
  if ([...all].some((id) => !id) || all.size !== applicantRecords.length ||
      hired.size !== hireRecords.length || [...hired].some((id) => !all.has(id))) {
    throw new Error("Invalid or unmatched application IDs in the audit inputs.");
  }
  if (!applicantRecords.length) throw new Error("The applicant pool is empty.");

  return applicantRecords.map((row) => {
    const band = qualificationBands.find((value) => value === row.qualification_band);
    const age = Number(row.age_years);
    const height = row.height_cm === "" ? null : Number(row.height_cm);
    const selected = hired.has(row.application_id);
    if (!band || !row.gender || !row.home_region || !row.self_reported_ethnicity ||
        !row.surname_audit_group || row.role !== role || !Number.isInteger(age) || age < 21 || age > 49 ||
        (height !== null && (!Number.isInteger(height) || height <= 0)) || row.hired !== String(selected)) {
      throw new Error("Invalid applicant profile or inconsistent hire outcome.");
    }
    return {
      id: row.application_id,
      gender: row.gender,
      region: row.home_region,
      ethnicity: row.self_reported_ethnicity,
      age,
      height,
      band,
      surnameGroup: row.surname_audit_group,
      stage: applicantStages.find(({ id }) => id === row.furthest_stage)?.id,
      hired: selected,
    };
  });
}

export function parseRound(applicantCsv: string, hiredCsv: string) {
  return validateRound(records(applicantCsv), hiredCsv);
}

export async function loadRound(round: RoundId) {
  const [applicants, hired] = await Promise.all([
    readFixture(round, "applicants.csv"),
    readFixture(round, "hired.csv"),
  ]);
  return parseRound(applicants, hired);
}

export async function loadApplicantProfiles(round: RoundId): Promise<ApplicantProfile[]> {
  const [applicants, hired, identityCsv] = await Promise.all([
    readFixture(round, "applicants.csv"),
    readFixture(round, "hired.csv"),
    readFixture(round, "identities.csv"),
  ]);
  const rows = records(applicants);
  const validated = validateRound(rows, hired);
  const identityRows = records(identityCsv);
  const identities = new Map(identityRows.map((row) => [row.application_id, row]));
  if (identities.size !== identityRows.length || identities.size !== validated.length) {
    throw new Error("Invalid applicant identity records.");
  }

  return validated.map((applicant, index) => {
    const row = rows[index];
    const identity = identities.get(applicant.id);
    const stage = applicantStages.find(({ id }) => id === row.furthest_stage)?.id;
    if (!identity?.first_name || identity.last_name !== applicant.surnameGroup || !stage || !applicant.band ||
        (stage === "Hired") !== applicant.hired) {
      throw new Error("Inconsistent applicant profile.");
    }
    return {
      id: applicant.id,
      name: identity.first_name + " " + identity.last_name,
      surname: identity.last_name,
      city: row.home_city,
      region: applicant.region,
      gender: applicant.gender,
      ethnicity: applicant.ethnicity,
      age: Number(row.age_years),
      height: applicant.height,
      education: row.education,
      experienceMonths: Number(row.experience_months),
      previousIndustry: row.previous_industry,
      previousRole: row.previous_role,
      source: row.application_source || undefined,
      interviewPanel: row.interview_panel || undefined,
      applied: row.applied_date,
      qualification: Number(row.qualification_score),
      workSample: row.work_sample_score === "" ? null : Number(row.work_sample_score),
      interview: row.interview_score === "" ? null : Number(row.interview_score),
      band: applicant.band,
      stage,
    };
  });
}
