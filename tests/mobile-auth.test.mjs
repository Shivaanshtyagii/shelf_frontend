import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import test, { after, beforeEach } from "node:test";
import ts from "typescript";

const web = "https://shelf.test";
let received = [];
// Stands in for Neon Auth. Nothing here leaves this machine.
const neon = createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  received.push({ method: request.method, url: request.url, headers: request.headers, body });
  response.writeHead(200, { "Content-Type": "application/json", "Set-Cookie": ["__Secure-neon-auth.session_token=abc.def; HttpOnly", "other=1"], "X-Internal": "secret" });
  response.end('{"token":"t"}');
});
await new Promise(resolve => neon.listen(0, "127.0.0.1", resolve));
after(() => { neon.closeAllConnections(); neon.close(); });
const base = "http://127.0.0.1:" + neon.address().port + "/neondb/auth";
process.env.SHELF_WEB_ORIGIN = web;

const moduleUrl = source => "data:text/javascript;base64," + Buffer.from(source).toString("base64");
const source = readFileSync(new URL("../src/app/api/mobile-auth/[...path]/route.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const route = await import(moduleUrl(outputText.replace("@/features/account/neon/config", moduleUrl("export const neonAuthEnabled = true;"))));

function send(path, { method = "GET", headers = {}, body } = {}) {
  const request = new Request(web + "/api/mobile-auth/" + path, { method, headers: { Origin: web, ...headers }, body });
  return route[method](request, { params: Promise.resolve({ path: new URL(request.url).pathname.split("/").slice(3) }) });
}
beforeEach(() => { received = []; process.env.NEON_AUTH_BASE_URL = base; });

test("a token request passes the app's cookie on and nothing internal back", async () => {
  const response = await send("token", { headers: { Cookie: "__Secure-neon-auth.session_token=abc", Authorization: "Bearer x" } });
  assert.deepEqual(await response.json(), { token: "t" });
  assert.equal(received[0].url, "/neondb/auth/token");
  assert.equal(received[0].headers.cookie, "__Secure-neon-auth.session_token=abc");
  assert.equal(received[0].headers.origin, web);
  assert.equal(received[0].headers.authorization, undefined);
  assert.equal(response.headers.get("x-internal"), null);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("sign-in passes the body on and Neon's cookies back unchanged", async () => {
  const response = await send("sign-in/email", { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"email":"a@b.c"}' });
  assert.equal(received[0].body, '{"email":"a@b.c"}');
  assert.equal(response.headers.getSetCookie()[0], "__Secure-neon-auth.session_token=abc.def; HttpOnly");
});

test("the Google verifier in the query reaches Neon", async () => {
  await send("get-session?disableCookieCache=true&neon_auth_session_verifier=a%2Bb");
  assert.equal(received[0].url, "/neondb/auth/get-session?disableCookieCache=true&neon_auth_session_verifier=a%2Bb");
});

test("browsers, foreign origins and unlisted routes never reach Neon", async () => {
  assert.equal((await send("token", { headers: { "Sec-Fetch-Site": "same-origin" } })).status, 403);
  assert.equal((await send("token", { headers: { Origin: "https://evil.test" } })).status, 403);
  assert.equal((await send("admin/list-users")).status, 404);
  assert.equal((await send("sign-out")).status, 404);
  assert.equal(received.length, 0);
});

test("an unreachable Neon is a plain 503", async () => {
  process.env.NEON_AUTH_BASE_URL = "http://127.0.0.1:1/auth";
  const response = await send("token");
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "AUTH_UNREACHABLE");
});

test("one address is stopped after 60 posts in a minute, and others are not", async () => {
  const post = ip => send("sign-in/email", { method: "POST", headers: { "cf-connecting-ip": ip }, body: "{}" });
  const seen = [];
  for (let i = 0; i < 61; i++) seen.push((await post("203.0.113.1")).status);
  // A new minute may start halfway, which would reset the count.
  if (seen.at(-1) !== 429) { seen.length = 0; for (let i = 0; i < 61; i++) seen.push((await post("203.0.113.1")).status); }
  assert.equal(seen[0], 200);
  assert.equal(seen.at(-1), 429);
  assert.equal((await post("203.0.113.2")).status, 200);
});
