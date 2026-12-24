import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const exams = JSON.parse(readFileSync(new URL("../src/features/listings/exams.json", import.meta.url), "utf8"));

test("Explore import keeps topics within the workbook's exam and subject groups", () => {
  assert.ok(exams["JEE Main"].Physics.includes("Mechanics"));
  assert.ok(!exams["JEE Main"].Physics.includes("Calculus"));
  assert.ok(exams["JEE Main"].Mathematics.includes("Calculus"));
  assert.ok(exams["NEET UG"].Biology.includes("Botany"));
  assert.ok(!exams["JEE Main"].Biology);
  assert.ok(exams["UPSC CSE"]["General Studies"].includes("Polity"));
});

test("catalog choices fit listing validation and keep custom-only groups", () => {
  for (const [exam, subjects] of Object.entries(exams)) {
    assert.ok(exam.trim() && exam.length <= 100);
    for (const [subject, topics] of Object.entries(subjects)) {
      assert.ok(subject.trim() && subject.length <= 80);
      assert.equal(topics.length, new Set(topics).size);
      assert.ok(topics.every(topic => topic.trim() && topic.length <= 100));
    }
  }
  assert.ok(Array.isArray(exams["JEE Main"].Drawing));
});
