// Neon returns to a trusted web origin. The app holds the challenge cookie required to redeem the verifier.
export function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const values = query.getAll("neon_auth_session_verifier");
  const localPreview = process.env.NODE_ENV === "development" && new URL(request.url).hostname === "localhost" && query.get("preview") === "expo";
  const destination = new URL(localPreview ? "exp://127.0.0.1:8081/--/auth/google" : "shelfhub://auth/google");
  if (!query.has("error") && values.length === 1 && /^[\w.~%+/=-]{8,2048}$/.test(values[0])) {
    destination.searchParams.set("neon_auth_session_verifier", values[0]);
  } else {
    destination.searchParams.set("error", "sign_in_failed");
  }
  return new Response(null, { status: 302, headers: {
    Location: destination.href, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
  } });
}
