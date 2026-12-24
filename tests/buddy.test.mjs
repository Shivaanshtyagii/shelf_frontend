import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

async function load(name) {
  const source = readFileSync(new URL(`../src/features/discovery/${name}.ts`, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
  return import("data:text/javascript," + encodeURIComponent(outputText));
}

const { buddyPlacement } = await load("buddyPlacement");
const { buddyTip } = await load("buddyTips");

test("only guidance surfaces offer a single short tip", () => {
  const query = new URLSearchParams();
  for (const path of ["/", "/college", "/campus-marketplace", "/account", "/upload"]) {
    assert.equal(buddyPlacement(path, query), "full");
    assert.ok(buddyTip(path).length <= 60);
  }
  for (const path of ["/notes/123", "/messages", "/moderation", "/members/123", "/my-stuff", "/saved-notes", "/account/dashboard"]) {
    assert.equal(buddyPlacement(path, query), "dock");
    assert.equal(buddyTip(path), undefined);
  }
});

test("invalid note paths, callbacks, account actions and unknown paths stay clear", () => {
  for (const path of ["/notes/", "/notes/123/other", "/account/neon-callback", "/unknown"]) {
    assert.equal(buddyPlacement(path, new URLSearchParams()), "hidden");
  }
  for (const query of ["token=x", "mode=reset", "error=google", "verified=1"]) {
    assert.equal(buddyPlacement("/account", new URLSearchParams(query)), "hidden");
  }
});

test("hover guidance distinguishes navigation, upload and card actions", async () => {
  const { featureTip } = await load("buddyTips");
  const control = (textContent, href, selector) => ({
    textContent, closest: () => null, matches: value => value === selector,
    getAttribute: name => name === "href" ? href : null,
  });
  assert.match(featureTip(control("Upload", "/upload")), /Share notes/);
  assert.match(featureTip(control("Save draft")), /private/);
  assert.match(featureTip(control("", "", ".note-document .reader-page")), /page controls/);
  assert.match(featureTip(control("View fullscreen")), /Expand/);
  assert.match(featureTip(control("Print PDF")), /print/);
  assert.match(featureTip(control("Bookmark PDF")), /library/);
  assert.match(featureTip(control("View PDF")), /document/);
  assert.match(featureTip(control("", "", "input[name=pricing]")), /free/);
  assert.match(featureTip(control("Request pickup")), /owner/);
});

test("guest introduction expires after 90 seconds without restarting on reload", async () => {
  const { initialPreference } = await load("buddyPreference");
  const end = initialPreference(null, null, true, 1000);
  assert.equal(end, 91000);
  assert.equal(initialPreference(String(end), null, true, 90000), end);
  assert.equal(initialPreference(String(end), null, true, end), "Quiet");
  assert.equal(initialPreference("invalid", null, true, 1000), "Quiet");
});

test("members and previous visitors default to Quiet and explicit choices persist", async () => {
  const { initialPreference } = await load("buddyPreference");
  assert.equal(initialPreference(null, null, false, 1000), "Quiet");
  assert.equal(initialPreference(null, "On", true, 1000), "Quiet");
  assert.equal(initialPreference(null, "Hide", true, 1000), "Hide");
  for (const mode of ["On", "Quiet", "Hide"]) {
    for (const guest of [true, false]) assert.equal(initialPreference(mode, null, guest, 200000), mode);
  }
});
