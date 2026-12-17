import test from "node:test";
import assert from "node:assert/strict";
import { listingBody, listingKey, metadataProblem, pdfLimit, pdfProblem, referenceDescription, suggestMetadata } from "../src/features/upload/bulk-pdf.ts";

const file = (name, path = "", extra = {}) => ({ name, size: 2000, type: "application/pdf", webkitRelativePath: path, ...extra });
const fields = { title: " Practice Set 2 ", subject: " Mathematics ", branch: "Common first-year courses", semester: "1", description: "A revision set.", materialType: "NOTES" };

test("uses semester and subject folders without inventing a branch", () => {
  const { fields: row } = suggestMetadata(file("Revision_Set.pdf", "Study/1st Year/SEM 2/Maths/questions/Revision_Set.pdf"));
  assert.equal(row.title, "Revision Set");
  assert.equal(row.subject, "Maths");
  assert.equal(row.semester, "2");
  assert.equal(row.branch, "");
  assert.equal(row.description, "");
});

test("leaves flat uploads and generic folder subjects to the reviewer", () => {
  assert.equal(suggestMetadata(file("Sheet.pdf")).fields.semester, "");
  assert.equal(suggestMetadata(file("Sheet.pdf", "Study/SEM 4/PYQs/Sheet.pdf")).fields.subject, "");
  assert.equal(suggestMetadata(file("Sheet.pdf", "Study/SEM 4/PYQs/Sheet.pdf")).fields.materialType, "PYQ");
  assert.equal(suggestMetadata(file("Mid-term Evaluation.pdf", "Study/SEM 4/Research/Mid-term Evaluation.pdf")).needsReview, true);
});

test("filters PDFs by extension, MIME and size", () => {
  assert.equal(pdfProblem(file("A.PDF", "", { type: "" })), "");
  assert.ok(pdfProblem(file("A.pdf", "", { type: "image/png" })));
  assert.ok(pdfProblem(file("A.exe")));
  assert.ok(pdfProblem(file("A.pdf", "", { size: pdfLimit + 1 })));
  assert.ok(pdfProblem(file("A.pdf", "", { size: 0 })));
});

test("requires reviewed metadata and accepts only valid semester numbers", () => {
  assert.equal(metadataProblem(fields), "");
  assert.ok(metadataProblem({ ...fields, branch: "" }));
  assert.ok(metadataProblem({ ...fields, semester: "1.5" }));
  assert.ok(metadataProblem({ ...fields, semester: "0" }));
  assert.ok(metadataProblem({ ...fields, semester: "100" }));
  assert.ok(metadataProblem({ ...fields, description: "" }));
  assert.equal(referenceDescription({ ...fields, semester: "" }), "");
  assert.match(referenceDescription(fields), /Mathematics \(semester 1\)/);
});

test("duplicate key ignores casing, extra spaces and equivalent semester forms", () => {
  assert.equal(listingKey(fields), listingKey({ ...fields, title: "practice  set 2", semester: "01" }));
  assert.notEqual(listingKey(fields), listingKey({ ...fields, branch: "Mechanical Engineering" }));
});

test("uses the authenticated normal campus listing contract with explicit publishing", () => {
  assert.deepEqual(listingBody(fields, "asset123", false, 0), {
    scope: "CAMPUS_MATERIALS", title: "Practice Set 2", subject: "Mathematics",
    branch: "Common first-year courses", semester: 1, description: "A revision set.",
    materialType: "NOTES", assetId: "asset123", priceMinor: 0, publish: false, revision: 0,
  });
  assert.equal(listingBody(fields, "asset123", true, 3).publish, true);
  assert.equal(listingBody(fields, "asset123", true, 3).revision, 3);
});
