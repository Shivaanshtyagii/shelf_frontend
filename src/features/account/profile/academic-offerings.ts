import { useSuggestions } from "./CollegeField";

type Offering = { degree: string; branch: string; alias: string | null };

export function normalizeAcademicName(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

export function useAcademicOfferings(collegeCode?: string | null) {
  return useSuggestions<Offering>(collegeCode
    ? "/institutions/catalog/" + encodeURIComponent(collegeCode) + "/offerings" : null);
}

export function branchChoices(rows: Offering[], search: string, degree?: string) {
  const query = normalizeAcademicName(search);
  const choices = new Map<string, { key: string; label: string }>();
  for (const row of rows) {
    if (degree !== undefined && normalizeAcademicName(row.degree) !== normalizeAcademicName(degree)) continue;
    const key = normalizeAcademicName(row.branch);
    if (!key || (!key.includes(query) && !normalizeAcademicName(row.alias ?? "").includes(query))) continue;
    if (!choices.has(key)) choices.set(key, { key, label: row.branch });
  }
  return Array.from(choices.values());
}
