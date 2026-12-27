// The email's link lands here after Neon has checked it. Neon refuses app addresses, so this page offers the app and
// the website's own form. It opens nothing by itself, because mail scanners follow links too and a token works once.
export function GET(request: Request) {
  const url = new URL(request.url);
  const values = url.searchParams.getAll("token");
  const token = !url.searchParams.has("error") && values.length === 1 && /^[\w.~-]{8,512}$/.test(values[0]) ? values[0] : undefined;
  const localPreview = process.env.NODE_ENV === "development" && url.hostname === "localhost" && url.searchParams.get("preview") === "expo";
  const app = localPreview ? "exp://127.0.0.1:8081/--/reset-password" : "shelfhub://reset-password";
  const body = token
    ? `<h1>Choose a new password</h1><p>Continue in the ShelfHub app, or use the website if this isn’t your phone.</p>
<a class="main" href="${app}?token=${token}">Open the ShelfHub app</a><a href="/account?mode=reset&amp;token=${token}">Continue on the website</a>`
    : `<h1>That link doesn’t work any more</h1><p>Reset links work once and only for a short time.</p><a class="main" href="/account?mode=forgot">Email me a new link</a>`;
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Reset your password · ShelfHub</title>
<style>body{margin:0;min-height:100vh;display:grid;place-content:center;background:#fffdf6;color:#172727;font:16px/1.5 system-ui,sans-serif}main{max-width:22rem;padding:1.5rem;display:grid;gap:1rem}h1,p{margin:0}h1{font-size:1.5rem}a{display:block;padding:.85rem 1rem;border-radius:12px;text-align:center;font-weight:600;color:#073b2a;background:#bfe8d2;text-decoration:none}a.main{color:#fffdf6;background:#073b2a}a:focus-visible{outline:3px solid #0b7450;outline-offset:3px}</style></head><body><main>${body}</main></body></html>`;
  return new Response(page, { status: token ? 200 : 400, headers: {
    "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  } });
}
