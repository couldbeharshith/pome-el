import { runAudit } from "../lib/audit";
import { loadRound } from "../lib/fixtures";
import { defaultRound } from "../lib/rounds";
import Dashboard from "./dashboard";

export default async function Page() {
  return <Dashboard initialResult={runAudit(await loadRound(defaultRound))} />;
}
