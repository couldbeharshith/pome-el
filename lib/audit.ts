import { dimensions, type DimensionId } from "./rounds";

export const qualificationBands = ["Foundation", "Proficient", "Advanced"] as const;
export type QualificationBand = (typeof qualificationBands)[number];

export type Applicant = {
  id: string;
  gender: string;
  region: string;
  ethnicity: string;
  age: number;
  height: number | null;
  band: QualificationBand;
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
  adjustedP: number | null;
  flagged: boolean;
};

export type AuditResult = {
  applicants: number;
  hires: number;
  rate: number;
  tests: number;
  flags: number;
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
  age: ({ age }) => age <= 25 ? "21–25 years" : age <= 30 ? "26–30 years" : age <= 39 ? "31–39 years" : "40+ years",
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

function choose(total: number, selected: number): number {
  const size = Math.min(selected, total - selected);
  let result = 1;
  for (let index = 1; index <= size; index++) {
    result *= (total - size + index) / index;
  }
  return result;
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
    for (let selected = min; selected <= max; selected++) {
      const probability = choose(group.applicants, selected) *
        choose(rest.applicants, hires - selected) / choose(applicants, hires);
      for (const [index, mass] of distribution.entries()) {
        next[index + selected - min] += mass * probability;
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

function compare(group: string, groupMembers: Applicant[], others: Applicant[]) {
  const totals = count(groupMembers);
  const rest = count(others);
  const strata = qualificationBands.map((band) => ({
    group: count(groupMembers.filter((member) => member.band === band)),
    rest: count(others.filter((member) => member.band === band)),
  }));
  const supported = Math.min(totals.applicants, rest.applicants) >= auditPolicy.minimumGroupSize &&
    strata.every(({ group, rest }) =>
      Math.min(group.applicants, rest.applicants) >= auditPolicy.minimumInBand);
  const difference = supported ? strata.reduce((sum, { group, rest }) => {
    const weight = (group.applicants + rest.applicants) / (totals.applicants + others.length);
    return sum + weight * (group.hires / group.applicants - rest.hires / rest.applicants);
  }, 0) : null;

  const row: Comparison = {
    ...totals,
    group,
    rest,
    rate: totals.hires / totals.applicants,
    interval: wilsonInterval(totals.hires, totals.applicants),
    difference,
    adjustedP: null,
    flagged: false,
  };
  return { row, p: supported ? exactStratifiedP(strata) : null };
}

export function runAudit(applicants: Applicant[]): AuditResult {
  const evidence = dimensions.map(({ id, label }) => {
    const classify = groupBy[id];
    const groups = Map.groupBy(applicants, classify);
    const comparisons = [...groups].map(([group, members]) =>
      compare(group, members, applicants.filter((member) => classify(member) !== group)),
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
    rate: totals.hires / totals.applicants,
    tests: tests.length,
    flags,
    evidence: evidence.map(({ id, label, comparisons }) => ({
      id, label, rows: comparisons.map(({ row }) => row),
    })),
  };
}
