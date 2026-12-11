import { currentSession } from "../../lib/session";
import { readResume } from "../../lib/store";

export async function GET(request: Request) {
  const session = await currentSession();
  const bytes = session && readResume(session,new URL(request.url).searchParams.get("application"));
  if (!bytes) return new Response(null,{status:404,headers:{"Cache-Control":"private, no-store"}});
  return new Response(new Uint8Array(bytes),{headers:{"Content-Type":"application/pdf","Content-Disposition":'attachment; filename="resume.pdf"',
    "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}
