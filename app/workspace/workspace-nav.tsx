import Link from "next/link";
import { ClipboardList, FolderOpen, Plus } from "lucide-react";

export function WorkspaceNav({ active }: { active: "rounds" | "import" | "tracking" | "roles" }) {
  return <nav className="workspace-nav" aria-label="Employer workspace">
    <Link href="/workspace/roles" aria-current={active === "roles" ? "page" : undefined}><ClipboardList size={16} /> Manage roles</Link>
    <Link href="/workspace" aria-current={active === "rounds" ? "page" : undefined}><FolderOpen size={16} /> Hiring rounds</Link>
    <Link href="/workspace/import" aria-current={active === "import" ? "page" : undefined}><Plus size={16} /> Import a round</Link>
    <Link href="/workspace/tracking" aria-current={active === "tracking" ? "page" : undefined}><ClipboardList size={16} /> Applicant tracking</Link>
  </nav>;
}

