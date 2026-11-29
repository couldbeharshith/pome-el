import { isFixtureFile, isRound, readFixture } from "../../../../../lib/fixtures";

export async function GET(_request: Request, { params }: {
  params: Promise<{ round: string; file: string }>;
}) {
  const { round, file } = await params;
  if (!isRound(round) || !isFixtureFile(file)) {
    return new Response("File not found.", { status: 404 });
  }
  return new Response(await readFixture(round, file), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="fairhire-' + round + "-" + file + '"',
    },
  });
}
