export const pdfLimit = 256 * 1024 ** 2;
export const bulkMaterialTypes = ["NOTES", "PYQ", "LAB_MANUAL", "CHEATSHEET", "HANDWRITTEN", "MID_SEM", "END_SEM"] as const;
export type BulkMaterialType = typeof bulkMaterialTypes[number];
export type BulkMetadata = { title: string; subject: string; branch: string; semester: string; description: string; materialType: BulkMaterialType };
export type BulkSource = { name: string; size: number; type: string; webkitRelativePath?: string };

export function pdfProblem(file: BulkSource) {
  if (!/\.pdf$/i.test(file.name) || (file.type && !["application/pdf", "application/octet-stream"].includes(file.type))) return "Not a PDF.";
  if (!file.size || file.size > pdfLimit) return "PDF must be non-empty and no larger than 256 MiB.";
  return "";
}

const clean = (value: string) => value.replace(/_/g, " ").replace(/\s+/g, " ").trim();
const semesterFolder = /^sem(?:ester)?[ ._-]*(\d{1,2})$/i;

export function suggestMetadata(file: BulkSource): { fields: BulkMetadata; needsReview: boolean } {
  const title = clean(file.name.replace(/\.pdf$/i, "")).slice(0, 120);
  const folders = (file.webkitRelativePath ?? "").split("/").slice(0, -1);
  const semIndex = folders.findIndex(folder => semesterFolder.test(folder));
  const semester = semIndex < 0 ? "" : String(Number(folders[semIndex].match(semesterFolder)?.[1]));
  const category = semIndex >= 0 ? clean(folders[semIndex + 1] ?? "") : "";
  const generic = /^(books?|pdfs?|notes|questions|pyqs?|assignments?|papers?|misc|slides)$/i;
  const subject = category && !generic.test(category) ? category.slice(0, 80) : "";
  const source = clean([file.name, ...folders.slice(semIndex + 1)].join(" "));
  const type: BulkMaterialType = /\b(?:mid[ -]?sem(?:ester)?|midterm)\b/i.test(source) ? "MID_SEM"
    : /\b(?:end[ -]?sem(?:ester)?|final exam)\b/i.test(source) ? "END_SEM"
    : /\b(?:pyqs?|previous year)\b/i.test(source) ? "PYQ"
    : /\b(?:lab manual|lab experiment)\b/i.test(source) ? "LAB_MANUAL"
    : /\b(?:handwritten)\b/i.test(source) ? "HANDWRITTEN"
    : /\b(?:cheat ?sheet|formula sheet)\b/i.test(source) ? "CHEATSHEET" : "NOTES";
  const needsReview = /\b(?:thesis|dissertation|plag(?:iarism)?|evaluation|marksheet|transcript|resume|timetable|time table|project report|summer rp)\b/i.test(source);
  return { needsReview, fields: { title, subject, branch: "", semester, materialType: type, description: "" } };
}

export function referenceDescription(row: BulkMetadata): string {
  return row.subject.trim() && validSemester(row.semester)
    ? `${row.title.trim()}. Supplementary study material for ${row.subject.trim()} (semester ${Number(row.semester)}).`
    : "";
}

const validSemester = (value: string) => /^\d{1,2}$/.test(value) && Number(value) >= 1;
export function metadataProblem(row: BulkMetadata) {
  if (!row.title.trim() || row.title.trim().length > 120) return "Enter a title up to 120 characters.";
  if (!row.subject.trim() || row.subject.trim().length > 80) return "Enter a subject up to 80 characters.";
  if (!row.branch.trim() || row.branch.trim().length > 80) return "Enter a branch up to 80 characters.";
  if (!validSemester(row.semester)) return "Enter a semester from 1 to 99.";
  if (!row.description.trim() || row.description.trim().length > 2000) return "Enter a description up to 2,000 characters.";
  return "";
}

export function listingKey(row: { title: string; subject: string; branch?: string | null; semester?: string | number | null }) {
  return JSON.stringify([row.title, row.subject, row.branch ?? "", String(Number(row.semester))].map(value =>
    value.normalize("NFKC").toLowerCase().trim().replace(/\s+/g, " ")));
}

export function listingBody(row: BulkMetadata, assetId: string, publish: boolean, revision: number) {
  return { scope: "CAMPUS_MATERIALS", title: row.title.trim(), subject: row.subject.trim(),
    branch: row.branch.trim(), semester: Number(row.semester), description: row.description.trim(),
    materialType: row.materialType, assetId, priceMinor: 0, publish, revision };
}
