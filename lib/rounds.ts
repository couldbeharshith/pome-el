export const rounds = [
  { id: "control", label: "Control round", hint: "Qualification-based baseline" },
  { id: "gender", label: "Gender disparity", hint: "Gender comparison" },
  { id: "intersection", label: "Intersectional disparity", hint: "Gender × region comparison" },
  { id: "surname", label: "Surname concentration", hint: "Selection rates by last name" },
  { id: "mixed", label: "Mixed signals", hint: "Overlapping disparities and outliers" },
] as const;

export type RoundId = (typeof rounds)[number]["id"];
export const defaultRound: RoundId = "intersection";
export const role = "Operations Management Associate";

export const dimensions = [
  { id: "gender-region", label: "Gender × region" },
  { id: "gender", label: "Gender" },
  { id: "region", label: "Region" },
  { id: "surname", label: "Last name" },
  { id: "ethnicity", label: "Ethnicity" },
  { id: "race", label: "Race" },
  { id: "age", label: "Age" },
  { id: "height", label: "Height" },
] as const;

export type DimensionId = (typeof dimensions)[number]["id"];
export const auditStages = ["Application", "Screening", "Work sample", "Interview", "Offer", "Hired"] as const;
export type AuditStage = (typeof auditStages)[number];

export const fixtureFiles = ["applicants.csv", "hired.csv", "identities.csv"] as const;
export type FixtureFile = (typeof fixtureFiles)[number];

export const roundAssetFiles = ["audit.json", "profiles.json", ...fixtureFiles] as const;

export function roundAssetPath(round: RoundId, file: (typeof roundAssetFiles)[number]) {
  return "/data/" + round + "/" + file;
}
