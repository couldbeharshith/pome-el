import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAuditUpload, stagePopulation } from "./import-round";
import { runAudit } from "./audit";

const pool = "application_id,gender,furthest_stage\na,W,Application\nb,M,Interview\nc,W,Hired";

test("imports link stable IDs, require authorized columns and reject mismatched outcomes", () => {
  const { applicants, enabled } = parseAuditUpload(pool, "application_id\nc", "Manager", ["gender"]);
  assert.equal(runAudit(applicants, enabled).hires, 1);
  assert.deepEqual(enabled, ["gender"]);
  assert.equal(stagePopulation(applicants, "Interview").length, 3);
  assert.equal(stagePopulation(applicants, "Interview").filter((person) => person.hired).length, 2);
  assert.throws(() => parseAuditUpload(pool, "application_id\nd", "Manager", ["gender"]), /must exist/);
  assert.throws(() => parseAuditUpload(pool, "application_id\nb", "Manager", ["gender"]), /stage/);
  assert.throws(() => parseAuditUpload(pool, "application_id\nc", "Manager", ["race"]), /self_reported_race/);
});

test("missing qualifications still allow labeled raw tests and descriptive concentrations", () => {
  const rows = Array.from({ length: 60 }, (_, i) => i + "," + (i < 30 ? "A" : "B"));
  const hires = Array.from({ length: 20 }, (_, i) => i);
  const input = parseAuditUpload(["application_id,gender", ...rows].join("\n"),
    ["application_id", ...hires].join("\n"), "Manager", ["gender"]);
  const audit = runAudit(input.applicants, input.enabled, true);
  assert.equal(audit.concentrations[0]?.group, "A");
  assert.ok(audit.evidence[0].rows.every((row) => row.method === "unadjusted" && row.flagged));
});
