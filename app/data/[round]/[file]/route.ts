import { runAudit } from "../../../../lib/audit";
import { isFixtureFile, isRound, loadApplicantProfiles, loadRound, readFixture } from "../../../../lib/fixtures";
import { roundAssetFiles, rounds } from "../../../../lib/rounds";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return rounds.flatMap(({ id }) => roundAssetFiles.map((file) => ({ round: id, file })));
}

export async function GET(_request: Request, { params }: {
  params: Promise<{ round: string; file: string }>;
}) {
  const { round, file } = await params;
  if (!isRound(round)) return new Response("Round not found.", { status: 404 });
  if (file === "audit.json") return Response.json(runAudit(await loadRound(round)));
  if (file === "profiles.json") return Response.json(await loadApplicantProfiles(round));
  if (!isFixtureFile(file)) return new Response("File not found.", { status: 404 });

  return new Response(await readFixture(round, file), {
    headers: { "Content-Type": "text/csv; charset=utf-8" },
  });
}
