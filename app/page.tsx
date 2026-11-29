import { runAudit } from "../lib/audit";
import { loadRound } from "../lib/fixtures";
import { defaultRound } from "../lib/rounds";
import Dashboard from "./dashboard";

export const dynamic = "force-dynamic";

export default async function Page() {
  return <Dashboard initialResult={runAudit(await loadRound(defaultRound))} />;
}
