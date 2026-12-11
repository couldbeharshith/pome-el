import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readSession, type AccountRole } from "./store";

export const sessionCookie = "fairhire_session";
export const accountPath = (role: AccountRole) => role === "employer" ? "/workspace" : "/applications";

export async function currentSession() {
  const token = (await cookies()).get(sessionCookie)?.value;
  return token && /^[a-f0-9]{64}$/.test(token) ? readSession(token) : undefined;
}

export async function requireAccount(role: AccountRole) {
  const session = await currentSession();
  if (!session) redirect("/sign-in?view=" + role);
  if (session.role !== role) redirect(accountPath(session.role));
  return session;
}
