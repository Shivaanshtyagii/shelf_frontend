import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { afterEach } from "node:test";
import ts from "typescript";

const load = async path => {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));
};
const reset = await load("../src/app/mobile-auth/reset/route.ts");
const android = await load("../src/app/.well-known/assetlinks.json/route.ts");
const apple = await load("../src/app/.well-known/apple-app-site-association/route.ts");
const token = "abcDEF123456789012345678";
const environment = { ...process.env };
afterEach(() => { process.env = { ...environment }; });

async function visit(query, { origin = "https://shelfhub.in", mode = "production" } = {}) {
  process.env.NODE_ENV = mode;
  const response = reset.GET(new Request(origin + "/mobile-auth/reset" + query));
  return { response, page: await response.text() };
}

test("a reset link offers the app and the website, and opens neither by itself", async () => {
  const { response, page } = await visit(`?token=${token}&next=https://evil.test`);
  assert.equal(response.status, 200);
  assert.deepEqual([...page.matchAll(/href="([^"]+)"/g)].map(match => match[1]), [`shelfhub://reset-password?token=${token}`, `/account?mode=reset&amp;token=${token}`]);
  assert.doesNotMatch(page, /<script|http-equiv|evil/);
});

test("missing, repeated, malformed and refused tokens never reach a link", async () => {
  for (const query of ["", "?token=short", `?token=${token}&token=${token}`, `?token=${token}%22%3E%3Cscript%3E`, `?token=${"a".repeat(513)}`, `?error=INVALID_TOKEN&token=${token}`]) {
    const { response, page } = await visit(query);
    assert.equal(response.status, 400, query);
    assert.doesNotMatch(page, /token=|<script/, query);
    assert.match(page, /mode=forgot/);
  }
});

test("the Expo preview works only on localhost in development", async () => {
  const local = "http://localhost:3000", query = `?preview=expo&token=${token}`;
  assert.match((await visit(query, { origin: local, mode: "development" })).page, /href="exp:\/\/127\.0\.0\.1:8081\/--\/reset-password\?token=/);
  for (const options of [{ origin: local }, { mode: "development" }]) assert.doesNotMatch((await visit(query, options)).page, /exp:/);
});

test("the reset page is never cached, referred, framed or logged", async () => {
  const { response } = await visit(`?token=${token}`);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  assert.match(response.headers.get("content-security-policy"), /default-src 'none'.*frame-ancestors 'none'/);
  const { default: config } = await load("../next.config.ts");
  assert.ok(config.logging.incomingRequests.ignore.some(pattern => pattern.test(`/mobile-auth/reset?token=${token}`)));
});

test("app links are announced only with a valid certificate or team", async () => {
  delete process.env.SHELF_ANDROID_CERT_SHA256;
  delete process.env.SHELF_APPLE_TEAM_ID;
  assert.equal(android.GET().status, 404);
  assert.equal(apple.GET().status, 404);
  const fingerprint = Array.from({ length: 32 }, () => "AB").join(":");
  process.env.SHELF_ANDROID_CERT_SHA256 = `nonsense, ${fingerprint.toLowerCase()}`;
  process.env.SHELF_APPLE_TEAM_ID = "ABCDE12345";
  const [statement] = await android.GET().json();
  assert.deepEqual(statement.target, { namespace: "android_app", package_name: "in.shelfhub.app", sha256_cert_fingerprints: [fingerprint] });
  const { applinks } = await apple.GET().json();
  assert.deepEqual(applinks.details[0].appIDs, ["ABCDE12345.in.shelfhub.app"]);
  // Signing in and resetting a password stay in the browser that started them.
  assert.deepEqual(applinks.details[0].components, [{ "/": "/notes/*" }, { "/": "/members/*" }, { "/": "/u/*" }]);
});
