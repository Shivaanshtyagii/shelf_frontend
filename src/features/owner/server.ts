import { cookies, headers } from "next/headers";
import { neonAuthEnabled } from "@/features/account/neon/config";
import { neonAuth } from "@/features/account/neon/server";

const backend = process.env.SHELF_API_ORIGIN ?? "http://localhost:8080";
const webOrigin = process.env.SHELF_WEB_ORIGIN ?? "http://localhost:3000";
const shelfSession = "SHELF_SESSION";
const sessionValue = /^[A-Za-z0-9+/_.=~-]{1,512}$/;

// Keep this separate from the API handler: the page renders nothing owner-specific
// until the backend confirms the authenticated session. Mutation checks still live there.
export async function ownerAccess(): Promise<boolean> {
  try {
    const authHeaders = new Headers();
    if (neonAuthEnabled) {
      const cookie = (await headers()).get("cookie");
      if (!cookie) return false;
      // Match the existing Neon API bridge. Never use the request Host or forward
      // its Authorization or proxy headers. Only a server-issued Neon token leaves Next.
      const tokenRequest = new Request(new URL("/api/auth/token", webOrigin), {
        headers: { cookie },
      });
      const response = await neonAuth().handler().GET(tokenRequest, { params: Promise.resolve({ path: ["token"] }) });
      if (!response.ok) return false;
      const data = await response.json();
      if (typeof data?.token !== "string" || !data.token) return false;
      authHeaders.set("Authorization", "Bearer " + data.token);
    } else {
      const sessions = (await cookies()).getAll(shelfSession);
      if (sessions.length !== 1 || !sessionValue.test(sessions[0].value)) return false;
      authHeaders.set("Cookie", shelfSession + "=" + sessions[0].value);
    }

    const response = await fetch(new URL("/api/owner/access", backend), {
      headers: authHeaders, cache: "no-store", redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    return response.ok && (await response.json())?.allowed === true;
  } catch {
    return false;
  }
}
