import { parse } from "csv-parse/sync";
import { qualificationBands, type Applicant } from "./audit";
import { auditStages, dimensions, type DimensionId } from "./rounds";

export const maxCsvBytes = 4 * 1024 * 1024;
export const maxApplicants = 5_000;
const missing = "Not recorded";
const dimensionColumns = {
  gender: "gender", region: "home_region", surname: "surname_audit_group",
  ethnicity: "self_reported_ethnicity", race: "self_reported_race", age: "age_years", height: "height_cm",
} as const;

function table(csv: string, label: string) {
  let columns: string[] = [];
  let rows: Record<string, string>[];
  try {
    rows = parse(csv, {
      bom: true, trim: true, skip_empty_lines: true, max_record_size: 4096,
      columns: (header: string[]) => { columns = header; return header; },
    });
  } catch {
    throw new Error(label + " contains an invalid CSV row. Check its delimiters and column lengths.");
  }
  if (!columns.includes("application_id") || new Set(columns).size !== columns.length) {
    throw new Error(label + " needs an application_id column and unique column headers.");
  }
  if (rows.length > maxApplicants) throw new Error(label + " exceeds the " + maxApplicants + " record limit.");
  return { columns, rows };
}

function ids(rows: Record<string, string>[], label: string) {
  const result = new Set<string>();
  for (const { application_id: id } of rows) {
    if (!id || id.length > 120 || result.has(id)) {
      throw new Error(label + " contains a blank, duplicate, or overlong application ID.");
    }
    result.add(id);
  }
  return result;
}

function measure(text: string | undefined, label: string, line: number, bounds: [number, number]) {
  if (!text) return null;
  const value = Number(text);
  if (!Number.isInteger(value) || value < bounds[0] || value > bounds[1]) {
    throw new Error("Enter a valid " + label + " in applicant record " + line + ".");
  }
  return value;
}

export function parseAuditUpload(applicantCsv: string, hiredCsv: string, role: string, selected: readonly DimensionId[]) {
  const { rows, columns } = table(applicantCsv, "The applicant pool");
  const hired = ids(table(hiredCsv, "The hired list").rows, "The hired list");
  const applied = ids(rows, "The applicant pool");
  if (!applied.size) throw new Error("The applicant pool is empty.");
  if ([...hired].some((id) => !applied.has(id))) {
    throw new Error("Every hired application ID must exist in the applicant pool.");
  }
  if (columns.some((column) => /^(?:name|full_name|first_name|last_name|e-?mail|e-?mail_address|phone|phone_number)$/i.test(column))) {
    throw new Error("Remove names and contact information from the audit CSV. Use the optional surname_audit_group column for an authorized surname audit.");
  }
  const enabled = dimensions.filter(({ id }) => selected.includes(id)).map(({ id }) => id);
  if (!enabled.length) throw new Error("Select at least one audit dimension.");
  for (const id of enabled) {
    const required = id === "gender-region" ? ["gender", "home_region"] : [dimensionColumns[id]];
    if (required.some((column) => !columns.includes(column) || !rows.some((row) => row[column]))) {
      throw new Error("The selected dimensions need recorded values in " + required.join(" and ") + ".");
    }
  }

  const applicants: Applicant[] = rows.map((row, index) => {
    const line = index + 1;
    const selected = hired.has(row.application_id);
    if (columns.includes("role") && row.role !== role) {
      throw new Error("Applicant record " + line + " does not match the role entered for this round.");
    }
    if (row.hired && row.hired !== String(selected)) {
      throw new Error("The hire outcome disagrees with the hired list in applicant record " + line + ".");
    }
    const band = qualificationBands.find((band) => band.toLowerCase() === row.qualification_band?.toLowerCase());
    if (row.qualification_band && !band) throw new Error("Invalid qualification band in applicant record " + line + ".");
    const stage = auditStages.find((stage) => stage.toLowerCase() === row.furthest_stage?.toLowerCase());
    if ((row.furthest_stage && !stage) || (stage && (stage === "Hired") !== selected)) {
      throw new Error("The furthest stage is invalid or disagrees with the hired list in applicant record " + line + ".");
    }
    return {
      id: row.application_id,
      hired: selected,
      band: band ?? null,
      stage: stage ?? (selected ? "Hired" : undefined),
      gender: enabled.includes("gender") || enabled.includes("gender-region") ? row.gender || missing : missing,
      region: enabled.includes("region") || enabled.includes("gender-region") ? row.home_region || missing : missing,
      surnameGroup: enabled.includes("surname") ? row.surname_audit_group || missing : missing,
      ethnicity: enabled.includes("ethnicity") ? row.self_reported_ethnicity || missing : missing,
      race: enabled.includes("race") ? row.self_reported_race || missing : undefined,
      age: enabled.includes("age") ? measure(row.age_years, "age", line, [14, 120]) : null,
      height: enabled.includes("height") ? measure(row.height_cm, "height", line, [50, 275]) : null,
    };
  });
  return { applicants, enabled };
}

export function stagesFor(applicants: Applicant[]) {
  if (applicants.some(({ stage }) => !stage)) return [];
  return auditStages.slice(1, -1).filter((stage) => applicants.some((applicant) => applicant.stage === stage));
}

export function stagePopulation(applicants: Applicant[], stage: (typeof auditStages)[number]) {
  const target = auditStages.indexOf(stage);
  const prior = Math.max(0, ...stagesFor(applicants).map((value) => auditStages.indexOf(value)).filter((index) => index < target));
  return applicants.filter(({ stage }) => stage && auditStages.indexOf(stage) >= prior)
    .map((applicant) => ({ ...applicant, hired: auditStages.indexOf(applicant.stage!) >= target }));
}
