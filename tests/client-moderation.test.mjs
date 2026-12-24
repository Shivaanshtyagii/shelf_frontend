import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/client-moderation.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
} });
const { samplePages, scanResult } = await import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));

test("browser page samples match server samples for short, long and previously held PDFs", () => {
  for (const [count, pages] of [
    [1, [1]], [2, [1,2]], [3, [1,2,3]], [4, [1,3,4]], [12, [1,7,12]],
    [13, [1,4,7,10,13]], [18, [1,5,10,14,18]], [27, [1,8,14,21,27]], [200, [1,51,101,150,200]],
  ]) assert.deepEqual(samplePages(count), pages);
});

test("client scores distinguish clean results, review hints and blocked uploads", () => {
  for (const score of [0, .00269, .399999]) assert.equal(scanResult([1], score).clientFlagHint, false);
  for (const score of [.40, .43841961, .70]) assert.equal(scanResult([1], score).clientFlagHint, true);
  for (const score of [.70001, 1]) assert.throws(() => scanResult([1], score), /Upload blocked/);
});

test("fallback preserves strong predictions and requests review for failed photo scans", () => {
  assert.equal(scanResult([], 0, true).clientFlagHint, true);
  assert.equal(scanResult([], 0, false).clientFlagHint, false);
  assert.equal(scanResult([1], .53, false).clientFlagHint, true);
  assert.throws(() => scanResult([1], .9, true), /Upload blocked/);
});
