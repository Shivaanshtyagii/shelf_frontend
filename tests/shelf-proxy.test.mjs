import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import test, { after, beforeEach } from "node:test";
import ts from "typescript";

// A local server stands in for Spring, and a stub stands in for Neon. Nothing here leaves this machine.
const web = "https://shelf.test";
const session = "session=member";
const mobileToken = "mobile.header-payload_1.signature";
const bearer = "Bearer " + mobileToken;

let received = [];
let answer;
let neonCalls = [];
let neonAnswer;

const spring = createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  received.push({ method: request.method, url: request.url, headers: request.headers, body });
  response.writeHead(answer.status, answer.headers);
  response.end(answer.body);
});
await new Promise(resolve => spring.listen(0, "127.0.0.1", resolve));
after(() => {
  spring.closeAllConnections();
  spring.close();
});

const moduleUrl = source => "data:text/javascript;base64," + Buffer.from(source).toString("base64");
globalThis.shelfProxyTestNeonAuth = () => ({
  handler: () => ({
    GET: async request => {
      neonCalls.push(request.headers.get("cookie"));
      return neonAnswer();
    },
  }),
});

async function loadRoute(apiOrigin) {
  process.env.SHELF_API_ORIGIN = apiOrigin;
  process.env.SHELF_WEB_ORIGIN = web;
  const source = readFileSync(new URL("../src/app/api/shelf/[...path]/route.ts", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022,
  } });
  return import(moduleUrl(outputText
    .replace("@/features/account/neon/config", moduleUrl("export const neonAuthEnabled = true;"))
    .replace("@/features/account/neon/server", moduleUrl("export const neonAuth = globalThis.shelfProxyTestNeonAuth;"))
    + "\n// " + apiOrigin));
}
const route = await loadRoute("http://127.0.0.1:" + spring.address().port);

function send(path, { method = "GET", headers = {}, body, handlers = route } = {}) {
  const request = new Request(web + "/api/shelf/" + path, { method, headers, body, duplex: "half" });
  const segments = new URL(request.url).pathname.slice("/api/shelf/".length).split("/");
  return handlers[method](request, { params: Promise.resolve({ path: segments }) });
}

beforeEach(() => {
  received = [];
  neonCalls = [];
  answer = { status: 200, headers: { "Content-Type": "application/json" }, body: '{"ok":true}' };
  neonAnswer = () => Response.json({ token: "neon.web.token" }, { headers: { "Set-Cookie": "session=renewed; HttpOnly" } });
});

test("bearer read relays the token to Spring without asking Neon", async () => {
  const response = await send("notes/42?part=1", { headers: { Authorization: bearer } });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("set-cookie"), null);
  assert.equal(received.length, 1);
  assert.equal(received[0].url, "/api/notes/42?part=1");
  assert.equal(received[0].headers.authorization, bearer);
  assert.deepEqual(neonCalls, []);
});

test("bearer scheme is case insensitive", async () => {
  const response = await send("notes/42", { headers: { Authorization: "bearer " + mobileToken } });
  assert.equal(response.status, 200);
  assert.equal(received[0].headers.authorization, bearer);
  assert.deepEqual(neonCalls, []);
});

for (const method of ["POST", "PUT", "DELETE"]) {
  test("bearer " + method + " works without an Origin", async () => {
    const body = method === "DELETE" ? undefined : '{"text":"hello"}';
    const headers = { Authorization: bearer, ...(body && { "Content-Type": "application/json" }) };
    const response = await send("notes/42/comments", { method, headers, body });
    assert.equal(response.status, 200);
    assert.equal(received[0].method, method);
    assert.equal(received[0].headers.authorization, bearer);
    assert.equal(received[0].body, body ?? "");
    assert.deepEqual(neonCalls, []);
  });
}

test("bearer write from another website's Origin is refused", async () => {
  const response = await send("notes/42/comments", { method: "POST", headers: { Authorization: bearer, Origin: "https://evil.test" }, body: "{}" });
  assert.equal(response.status, 403);
  assert.deepEqual(received, []);
});

test("bearer on a public read is relayed, so an expired token can be refreshed", async () => {
  await send("institutions", { headers: { Authorization: bearer } });
  assert.equal(received[0].headers.authorization, bearer);
  assert.deepEqual(neonCalls, []);
});

for (const path of ["notes/42", "institutions"]) {
  test("bearer 401 from Spring is preserved for " + path, async () => {
    answer = {
      status: 401,
      headers: { "Content-Type": "application/problem+json", "WWW-Authenticate": 'Bearer error="invalid_token"' },
      body: '{"detail":"Token expired."}',
    };
    const response = await send(path, { headers: { Authorization: bearer } });
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { detail: "Token expired." });
    assert.equal(response.headers.get("www-authenticate"), 'Bearer error="invalid_token"');
    assert.deepEqual(neonCalls, []);
  });
}

const malformed = {
  "an empty value": "",
  "another scheme": "Basic dXNlcjpwYXNz",
  "no token": "Bearer",
  "a bare token": mobileToken,
  "two tokens": "Bearer one two",
  "repeated headers": "Bearer one, Bearer two",
  "invalid characters": "Bearer one;two",
  "inner padding": "Bearer one=two",
};
for (const [name, value] of Object.entries(malformed)) {
  test("authorization with " + name + " is rejected", async () => {
    // A public read, so falling back to guest access would show up as a success.
    const response = await send("institutions", { headers: { Authorization: value } });
    assert.equal(response.status, 400);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(received, []);
    assert.deepEqual(neonCalls, []);
  });
}

for (const [name, value] of [["valid", bearer], ["malformed", "Basic dXNlcjpwYXNz"]]) {
  test(name + " authorization with cookies is rejected, not resolved to either account", async () => {
    for (const method of ["GET", "POST"]) {
      const response = await send("notes/42", { method, headers: { Authorization: value, Cookie: session, Origin: web } });
      assert.equal(response.status, 400);
    }
    assert.deepEqual(received, []);
    assert.deepEqual(neonCalls, []);
  });
}

test("bearer cannot reach a path outside the Spring API", async () => {
  for (const path of ["https:%2F%2Fevil.test", "%2F%2Fevil.test/x", "notes/a.b"]) {
    const response = await send(path, { headers: { Authorization: bearer } });
    assert.equal(response.status, 404);
  }
  assert.deepEqual(received, []);
});

test("bearer is not carried across an upstream redirect", async () => {
  answer = { status: 302, headers: { Location: "/api/elsewhere" }, body: "" };
  const response = await send("notes/42/download", { headers: { Authorization: bearer } });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get("location"), "/api/elsewhere");
  assert.equal(received.length, 1);
});

test("bearer failure is neither logged nor echoed", async t => {
  const written = [];
  for (const name of ["log", "info", "warn", "error", "debug"]) t.mock.method(console, name, (...values) => written.push(values));
  // Port 1 refuses connections.
  const offline = await loadRoute("http://127.0.0.1:1");
  const failed = await send("notes/42", { headers: { Authorization: bearer }, handlers: offline });
  assert.equal(failed.status, 503);
  assert.ok(!(await failed.text()).includes(mobileToken));
  const refused = await send("notes/42", { headers: { Authorization: bearer, Cookie: session } });
  const text = await refused.text();
  assert.ok(!text.includes(mobileToken) && !text.includes(session));
  assert.deepEqual(written, []);
});

test("cookie read exchanges the session for a Neon token", async () => {
  const response = await send("notes/42", { headers: { Cookie: session } });
  assert.equal(response.status, 200);
  assert.deepEqual(neonCalls, [session]);
  assert.equal(received[0].headers.authorization, "Bearer neon.web.token");
  assert.equal(received[0].headers.cookie, undefined);
  assert.equal(response.headers.get("set-cookie"), "session=renewed; HttpOnly");
});

test("cookie write needs Shelf's Origin", async () => {
  for (const headers of [{ Cookie: session }, { Cookie: session, Origin: "https://evil.test" }]) {
    const response = await send("notes/42/comments", { method: "POST", headers, body: "{}" });
    assert.equal(response.status, 403);
  }
  assert.deepEqual(received, []);
  assert.deepEqual(neonCalls, []);
  const response = await send("notes/42/comments", { method: "POST", headers: { Cookie: session, Origin: web }, body: "{}" });
  assert.equal(response.status, 200);
  assert.equal(received[0].headers.authorization, "Bearer neon.web.token");
  assert.equal(received[0].body, "{}");
});

test("cookie session refused by Spring is still a 502", async () => {
  answer = { status: 401, headers: {}, body: "" };
  const response = await send("notes/42", { headers: { Cookie: session } });
  assert.equal(response.status, 502);
});

test("guest reads stay open and private reads stay closed", async () => {
  neonAnswer = () => Response.json({}, { status: 401 });
  assert.equal((await send("institutions")).status, 200);
  assert.deepEqual(neonCalls, []);
  assert.equal((await send("notes/42")).status, 200);
  assert.equal(received[1].headers.authorization, undefined);
  assert.equal((await send("bookmarks")).status, 401);
  assert.equal(received.length, 2);
});
