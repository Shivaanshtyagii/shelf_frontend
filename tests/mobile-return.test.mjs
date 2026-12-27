import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { afterEach } from "node:test";
import ts from "typescript";

const load = async path => {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));
};
const { GET } = await load("../src/app/mobile-auth/return/route.ts");

const name = "neon_auth_session_verifier";
const verifier = "abcdefgh12345678";
const app = "shelfhub://auth/google";
const expo = "exp://127.0.0.1:8081/--/auth/google";
const failed = "?error=sign_in_failed";
const environment = process.env.NODE_ENV;
afterEach(() => { process.env.NODE_ENV = environment ?? "test"; });

function visit(query, { origin = "https://shelfhub.in", mode = "production" } = {}) {
  process.env.NODE_ENV = mode;
  return GET(new Request(origin + "/mobile-auth/return" + query)).headers.get("location");
}

test("the mobile return hands one verifier to the app and nothing else", () => {
  assert.equal(visit(`?${name}=${verifier}&next=https://evil.test&redirect=//evil.test`), `${app}?${name}=${verifier}`);
});

test("missing, repeated, malformed and refused returns carry no verifier", () => {
  for (const query of ["", `?${name}=short`, `?${name}=${verifier}&${name}=${verifier}`, `?${name}=${verifier}%0d%0aX:1`, `?${name}=${"a".repeat(2049)}`, `?error=access_denied&${name}=${verifier}`]) {
    assert.equal(visit(query), app + failed, query);
  }
});

test("the Expo preview works only on localhost in development", () => {
  const query = `?preview=expo&${name}=${verifier}`;
  const local = "http://localhost:3000";
  assert.equal(visit(query, { origin: local, mode: "development" }), `${expo}?${name}=${verifier}`);
  assert.equal(visit(query, { origin: local, mode: "production" }), `${app}?${name}=${verifier}`);
  assert.equal(visit(query, { mode: "development" }), `${app}?${name}=${verifier}`);
  assert.equal(visit(`?preview=other&${name}=${verifier}`, { origin: local, mode: "development" }), `${app}?${name}=${verifier}`);
});

test("the mobile return is never cached, referred or logged", async () => {
  const response = GET(new Request(`https://shelfhub.in/mobile-auth/return?${name}=${verifier}`));
  assert.equal(response.status, 302);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  assert.equal(await response.text(), "");

  const { default: config } = await load("../next.config.ts");
  const ignored = url => (config.logging?.incomingRequests?.ignore ?? []).some(pattern => pattern.test(url));
  assert.ok(ignored(`/mobile-auth/return?${name}=${verifier}`));
  assert.ok(ignored(`/mobile-auth/return?preview=expo&${name}=${verifier}`));
  assert.ok(!ignored("/notes/42?from=/mobile-auth/return"));
});
