import { neonAuthEnabled } from "@/features/account/neon/config";

// The app's way to Neon Auth, so a phone only ever has to reach this website.
// Unlike /api/auth, it passes Neon's own cookies through, because the app keeps its session itself.
const origin = process.env.SHELF_WEB_ORIGIN ?? "http://localhost:3000";
const allowed: Record<string, readonly string[]> = {
  GET: ["token", "get-session"],
  POST: [
    "sign-in/email", "sign-in/social", "sign-up/email", "sign-out", "request-password-reset", "reset-password",
    "email-otp/send-verification-otp", "email-otp/verify-email",
  ],
};

// Per address and minute. Generous, because mobile networks put many people behind one address.
const limits: Record<string, number> = { GET: 240, POST: 60 };
let minute = 0;
const counts = new Map<string, number>();

function limited(request: Request) {
  const now = Math.floor(Date.now() / 60_000);
  if (now !== minute || counts.size > 20_000) { minute = now; counts.clear(); }
  const key = request.method + " " + (request.headers.get("cf-connecting-ip") ?? "unknown");
  const count = (counts.get(key) ?? 0) + 1;
  counts.set(key, count);
  return count > limits[request.method];
}

function problem(status: number, message: string, code: string) {
  return Response.json({ message, code }, { status, headers: { "Cache-Control": "no-store" } });
}

async function relay(request: Request, { params }: RouteContext<"/api/mobile-auth/[...path]">) {
  const base = process.env.NEON_AUTH_BASE_URL;
  const path = (await params).path.join("/");
  if (!neonAuthEnabled || !base || !allowed[request.method]?.includes(path)) return problem(404, "This route is unavailable.", "NOT_FOUND");
  // Every browser sends this header and a page can't remove it. Browsers sign in through /api/auth.
  if (request.headers.has("sec-fetch-site") || request.headers.get("origin") !== origin) return problem(403, "This route is only for the ShelfHub app.", "APP_ONLY");
  if (limited(request)) return problem(429, "Too many tries. Wait a minute, then try again.", "RATE_LIMITED");

  const headers = new Headers({ Accept: "application/json", Origin: origin });
  for (const name of ["cookie", "content-type"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  try {
    const upstream = await fetch(base.replace(/\/+$/, "") + "/" + path + new URL(request.url).search, {
      method: request.method, headers, body: request.method === "GET" ? undefined : await request.text(),
      redirect: "manual", cache: "no-store", signal: AbortSignal.any([request.signal, AbortSignal.timeout(15_000)]),
    });
    const answer = new Headers({ "Cache-Control": "no-store" });
    const type = upstream.headers.get("content-type");
    if (type) answer.set("Content-Type", type);
    for (const cookie of upstream.headers.getSetCookie()) answer.append("Set-Cookie", cookie);
    return new Response(upstream.body, { status: upstream.status, headers: answer });
  } catch {
    return problem(503, "Sign-in is temporarily unavailable. Try again soon.", "AUTH_UNREACHABLE");
  }
}

export const GET = relay;
export const POST = relay;
