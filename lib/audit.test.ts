import assert from "node:assert/strict";
import { test } from "node:test";
import { runAudit, wilsonInterval } from "./audit";
import { loadApplicantProfiles, loadRound, parseRound, readFixture } from "./fixtures";
import type { DimensionId, RoundId } from "./rounds";

const expected: [RoundId, number, number, DimensionId | null][] = [
  ["control", 237, 61, null],
  ["gender", 263, 76, "gender"],
  ["intersection", 284, 87, "gender-region"],
  ["surname", 249, 65, "surname"],
];

for (const [round, applicants, hires, dimension] of expected) {
  test(round + " audit and profiles match the staged fixture", async () => {
    const audit = runAudit(await loadRound(round));
    assert.equal(audit.applicants, applicants);
    assert.equal(audit.hires, hires);
    if (dimension) {
      assert.ok(audit.evidence.find(({ id }) => id === dimension)?.rows.some(({ flagged }) => flagged));
    } else {
      assert.equal(audit.flags, 0);
    }

    const profiles = await loadApplicantProfiles(round);
    assert.equal(profiles.length, applicants);
    assert.equal(profiles.filter(({ stage }) => stage === "Hired").length, hires);
    assert.equal(new Set(profiles.map(({ stage }) => stage)).size, 5);
    assert.ok(new Set(profiles.map(({ qualification }) => qualification)).size > 30);
    assert.ok(new Set(profiles.map(({ experienceMonths }) => experienceMonths)).size > 35);
    assert.ok(profiles.every(({ stage, workSample, interview }) =>
      (workSample === null) === (stage === "Application") &&
      (interview === null) === (stage === "Application" || stage === "Work sample"),
    ));
  });
}

test("surname comparisons retain each named group and flag Singh", async () => {
  const audit = runAudit(await loadRound("surname"));
  const { rows } = audit.evidence.find(({ id }) => id === "surname")!;
  assert.ok(rows.length > 20);
  assert.ok(rows.every(({ group }) => group !== "All other surnames"));
  assert.equal(rows.reduce((total, row) => total + row.applicants, 0), audit.applicants);
  assert.equal(rows.reduce((total, row) => total + row.hires, 0), audit.hires);
  const singh = rows.find(({ group }) => group === "Singh");
  assert.ok(singh?.flagged);
  assert.equal(singh.hires, 26);
  assert.equal(singh.applicants, 47);
  assert.ok(rows.some(({ group, adjustedP }) => group !== "Singh" && adjustedP !== null));
  assert.ok(rows.some(({ group, adjustedP }) => group !== "Singh" && adjustedP === null));
});

test("linkage rejects a hire flag that disagrees with the hired file", async () => {
  const [applicants, hired] = await Promise.all([
    readFixture("control", "applicants.csv"),
    readFixture("control", "hired.csv"),
  ]);
  assert.throws(() => parseRound(applicants.replace(",true\n", ",false\n"), hired),
    /inconsistent hire outcome/);
  assert.throws(() => parseRound(applicants, hired + "FH-missing\n"), /unmatched application IDs/);
});

test("zero hires still have a positive Wilson upper bound", () => {
  const [lower, upper] = wilsonInterval(0, 30);
  assert.equal(lower, 0);
  assert.ok(upper > 0.1 && upper < 0.12);
});

test("mixed round has multiple audit signals and independently inspectable unusual records", async () => {
  const audit = runAudit(await loadRound("mixed"));
  assert.equal(audit.applicants, 837);
  assert.equal(audit.hires, 164);
  assert.equal(audit.flags, 6);
  assert.deepEqual(audit.evidence.filter(({ rows }) => rows.some(({ flagged }) => flagged)).map(({ id }) => id),
    ["gender-region", "gender", "region", "surname", "age"]);
  const profiles = await loadApplicantProfiles("mixed");
  assert.equal(profiles.length, audit.applicants);
  assert.equal(profiles.filter(({ stage }) => stage === "Hired").length, audit.hires);
  assert.equal(new Set(profiles.map(({ source }) => source)).size, 5);
  assert.ok(profiles.some(({ stage, interview }) => stage === "Hired" && interview === null));
  assert.ok(profiles.filter(({ workSample, interview }) =>
    workSample !== null && interview !== null && Math.abs(workSample - interview) >= 30).length > 50);
  assert.ok(profiles.some(({ qualification, stage }) => qualification >= 85 && stage !== "Hired"));
});
