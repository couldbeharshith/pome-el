import { isRound, loadApplicantProfiles } from "../../../../../lib/fixtures";

export async function GET(_request: Request, { params }: { params: Promise<{ round: string }> }) {
  const { round } = await params;
  if (!isRound(round)) return Response.json({ error: "Round not found." }, { status: 404 });
  return Response.json(await loadApplicantProfiles(round));
}
