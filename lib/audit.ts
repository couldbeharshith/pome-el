import { dimensions, type AuditStage, type DimensionId } from "./rounds";

export const qualificationBands = ["Foundation", "Proficient", "Advanced"] as const;
export type QualificationBand = (typeof qualificationBands)[number];

export type Applicant = {
  id: string;
  gender: string;
  region: string;
  ethnicity: string;
  race?: string;
  stage?: AuditStage;
  age: number | null;
  height: number | null;
  band: QualificationBand | null;
  surnameGroup: string;
  hired: boolean;
};

type Counts = { applicants: number; hires: number };
type Stratum = { group: Counts; rest: Counts };

export type Comparison = Counts & {
  group: string;
  rest: Counts;
  rate: number;
  interval: [number, number];
  difference: number | null;
  method: "adjusted" | "unadjusted" | null;
  adjustedP: number | null;
  flagged: boolean;
};

export type AuditResult = {
  applicants: number;
  hires: number;
  rate: number;
  tests: number;
  flags: number;
  concentrations: { dimension: string; group: string; hires: number; applicants: number }[];
  evidence: { id: DimensionId; label: string; rows: Comparison[] }[];
};

export const auditPolicy = {
  minimumGroupSize: 20,
  minimumInBand: 3,
  alpha: 0.05,
  minimumDifference: 0.1,
};

const groupBy: Record<DimensionId, (applicant: Applicant) => string> = {
  "gender-region": ({ gender, region }) => gender + " · " + region,
  gender: ({ gender }) => gender,
  region: ({ region }) => region,
  ethnicity: ({ ethnicity }) => ethnicity,
  race: ({ race }) => race ?? "Not recorded",
  age: ({ age }) => age === null ? "Not recorded" : age <= 25 ? "25 years and under" : age <= 30 ? "26–30 years" : age <= 39 ? "31–39 years" : "40+ years",
  height: ({ height }) => height === null ? "Not recorded" : height < 160 ? "Under 160 cm" : height < 175 ? "160–174 cm" : "175 cm and over",
  surname: ({ surnameGroup }) => surnameGroup,
};

function count(applicants: Applicant[]): Counts {
  return {
    applicants: applicants.length,
    hires: applicants.reduce((sum, applicant) => sum + Number(applicant.hired), 0),
  };
}

export function wilsonInterval(hires: number, applicants: number): [number, number] {
  const z = 1.95996398454;
  const rate = hires / applicants;
  const denominator = 1 + z ** 2 / applicants;
  const center = (rate + z ** 2 / (2 * applicants)) / denominator;
  const radius = z * Math.sqrt(
    rate * (1 - rate) / applicants + z ** 2 / (4 * applicants ** 2),
  ) / denominator;
  return [Math.max(0, center - radius), Math.min(1, center + radius)];
}

function hypergeometric(group: number, rest: number, hires: number, min: number, max: number) {
  // Start at the mode and walk in both directions to keep weights bounded.
  const mode = Math.floor((hires + 1) * (group + 1) / (group + rest + 2));
  const weights = Array<number>(max - min + 1);
  const forwardRatio = (selected: number) =>
    (group - selected) * (hires - selected) / ((selected + 1) * (rest - hires + selected + 1));
  weights[mode - min] = 1;
  for (let selected = mode; selected < max; selected++) {
    weights[selected + 1 - min] = weights[selected - min] * forwardRatio(selected);
  }
  for (let selected = mode - 1; selected >= min; selected--) {
    weights[selected - min] = weights[selected + 1 - min] / forwardRatio(selected);
  }
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map((weight) => weight / total);
}

// Condition on total hires and group size within each qualification band.
function exactStratifiedP(strata: Stratum[]): number {
  let expected = 0;
  let observed = 0;
  let offset = 0;
  let distribution = [1];
  for (const { group, rest } of strata) {
    const applicants = group.applicants + rest.applicants;
    const hires = group.hires + rest.hires;
    expected += hires * group.applicants / applicants;
    observed += group.hires;

    const min = Math.max(0, hires - rest.applicants);
    const max = Math.min(hires, group.applicants);
    const next = Array<number>(distribution.length + max - min).fill(0);
    for (const [selected, probability] of hypergeometric(group.applicants, rest.applicants, hires, min, max).entries()) {
      for (const [index, mass] of distribution.entries()) {
        next[index + selected] += mass * probability;
      }
    }
    distribution = next;
    offset += min;
  }

  const distance = Math.abs(observed - expected);
  const p = distribution.reduce((sum, mass, index) =>
    Math.abs(index + offset - expected) + 1e-10 >= distance ? sum + mass : sum, 0);
  return Math.min(1, p);
}

function compare(group: string, groupMembers: Applicant[], others: Applicant[], allowUnadjusted: boolean) {
  const totals = count(groupMembers);
  const rest = count(others);
  const strata = qualificationBands.map((band) => ({
    group: count(groupMembers.filter((member) => member.band === band)),
    rest: count(others.filter((member) => member.band === band)),
  })).filter(({ group, rest }) => group.applicants + rest.applicants > 0);
  const largeEnough = Math.min(totals.applicants, rest.applicants) >= auditPolicy.minimumGroupSize;
  const supported = largeEnough &&
    strata.reduce((total, { group, rest }) => total + group.applicants + rest.applicants, 0) === totals.applicants + rest.applicants &&
    strata.every(({ group, rest }) =>
      Math.min(group.applicants, rest.applicants) >= auditPolicy.minimumInBand);
  const difference = supported ? strata.reduce((sum, { group, rest }) => {
    const weight = (group.applicants + rest.applicants) / (totals.applicants + others.length);
    return sum + weight * (group.hires / group.applicants - rest.hires / rest.applicants);
  }, 0) : allowUnadjusted && largeEnough ? totals.hires / totals.applicants - rest.hires / rest.applicants : null;
  const method = supported ? "adjusted" : difference === null ? null : "unadjusted";

  const row: Comparison = {
    ...totals,
    group,
    rest,
    rate: totals.hires / totals.applicants,
    interval: wilsonInterval(totals.hires, totals.applicants),
    difference,
    method,
    adjustedP: null,
    flagged: false,
  };
  return { row, p: method ? exactStratifiedP(supported ? strata : [{ group: totals, rest }]) : null };
}

export function runAudit(applicants: Applicant[], enabled?: readonly DimensionId[], allowUnadjusted = false): AuditResult {
  const evidence = dimensions.filter(({ id }) => enabled ? enabled.includes(id) : id !== "race").map(({ id, label }) => {
    const classify = groupBy[id];
    const groups = Map.groupBy(applicants, classify);
    const comparisons = [...groups].map(([group, members]) =>
      compare(group, members, applicants.filter((member) => classify(member) !== group), allowUnadjusted),
    ).sort((a, b) => Number(a.p === null) - Number(b.p === null) ||
      b.row.rate - a.row.rate || a.row.group.localeCompare(b.row.group));
    return { id, label, comparisons };
  });
  const tests = evidence.flatMap(({ comparisons }) => comparisons)
    .filter((entry): entry is { row: Comparison; p: number } => entry.p !== null)
    .sort((a, b) => a.p - b.p);

  let corrected = 0;
  let flags = 0;
  for (const [index, { row, p }] of tests.entries()) {
    corrected = Math.min(1, Math.max(corrected, (tests.length - index) * p));
    row.adjustedP = corrected;
    row.flagged = corrected < auditPolicy.alpha && Math.abs(row.difference ?? 0) >= auditPolicy.minimumDifference;
    flags += Number(row.flagged);
  }

  const totals = count(applicants);
  return {
    ...totals,
    rate: totals.applicants ? totals.hires / totals.applicants : 0,
    tests: tests.length,
    flags,
    concentrations: evidence.flatMap(({ label, comparisons }) => comparisons
      .filter(({ row }) => totals.hires > 1 && row.hires === totals.hires && row.rest.applicants > 0 && !row.group.includes("Not recorded"))
      .map(({ row }) => ({ dimension: label, group: row.group, hires: row.hires, applicants: row.applicants }))),
    evidence: evidence.map(({ id, label, comparisons }) => ({
      id, label, rows: comparisons.map(({ row }) => row),
    })),
  };
}
