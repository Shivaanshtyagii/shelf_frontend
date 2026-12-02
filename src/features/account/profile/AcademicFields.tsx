import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { ProfileCombobox } from "./ProfileCombobox";

type College = { code: string; name: string; district: string; state: string };
type Offering = { degree: string; branch: string; alias: string | null };
type Values = { collegeName: string | null; collegeCode?: string | null; course: string | null; specialisation: string | null };

function useSuggestions<T>(url: string | null, delay = 0) {
  const [result, setResult] = useState<{ url: string; rows: T[]; failed?: boolean }>();
  useEffect(() => {
    if (!url) return;
    const abort = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const rows = await api<T[]>(url, { signal: abort.signal });
        if (!abort.signal.aborted) setResult({ url, rows });
      } catch {
        if (!abort.signal.aborted) setResult({ url, rows: [], failed: true });
      }
    }, delay);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [url, delay]);
  return result?.url === url ? result : undefined;
}

const degreeNames: Record<string, string> = {
  "B.Tech": "Bachelor of Technology", "M.Tech": "Master of Technology",
  "B.S.": "Bachelor of Science", MBA: "Master of Business Administration",
  "B.Arch": "Bachelor of Architecture", "B.Plan": "Bachelor of Planning",
  "B.Des": "Bachelor of Design", "Integrated B.Sc + M.Sc": "Integrated Master of Science MSc",
};

function normalize(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

export function AcademicFields({ profile }: { profile: Values }) {
  const [college, setCollege] = useState(profile.collegeName ?? "");
  const [code, setCode] = useState(profile.collegeCode ?? "");
  const [degree, setDegree] = useState(profile.course ?? "");
  const [branch, setBranch] = useState(profile.specialisation ?? "");
  const term = college.trim();
  const colleges = useSuggestions<College>(!code && term.length >= 2
    ? "/institutions/catalog?" + new URLSearchParams({ q: term }) : null, 180);
  const exact = colleges?.rows.filter(row => row.name === college);
  const resolvedCode = code || (exact?.length === 1 ? exact[0].code : "");
  const offerings = useSuggestions<Offering>(resolvedCode
    ? "/institutions/catalog/" + encodeURIComponent(resolvedCode) + "/offerings" : null);
  const rows = offerings?.rows ?? [];
  const degrees = [...new Set(rows.map(row => row.degree))];
  const branches = rows.filter(row => row.branch && normalize(row.degree) === normalize(degree));
  function changeCollege(value: string, nextCode: string) {
    if (value !== college || nextCode !== resolvedCode) { setDegree(""); setBranch(""); }
    setCollege(value);
    setCode(nextCode);
  }
  function changeDegree(value: string) {
    if (value !== degree) setBranch("");
    setDegree(value);
  }

  return <>
    <input type="hidden" name="collegeCode" value={resolvedCode} />
    <ProfileCombobox label="College or university" name="collegeName" maxLength={200} value={college}
      choices={(colleges?.rows ?? []).map(row => ({ key: row.code, label: row.name, detail: [row.district, row.state].filter(Boolean).join(", ") }))}
      onChange={value => changeCollege(value, "")} onSelect={row => changeCollege(row.label, row.key)} />
    <ProfileCombobox label="Course or degree" name="course" value={degree} maxLength={120}
      choices={degrees.filter(value => normalize(value + " " + (degreeNames[value] ?? "")).includes(normalize(degree))).map(value => ({ key: value, label: value }))}
      onChange={changeDegree} onSelect={row => changeDegree(row.label)} />
    <ProfileCombobox label="Branch or specialisation" name="specialisation" value={branch} maxLength={160}
      choices={branches.filter(row => normalize(row.branch).includes(normalize(branch)) || normalize(row.alias ?? "").includes(normalize(branch)))
        .map(row => ({ key: row.branch, label: row.branch }))}
      onChange={setBranch} onSelect={row => setBranch(row.label)} />
    {offerings && !offerings.failed && !rows.length && <small role="status">Course suggestions aren’t available for this college yet. You can enter your course and branch.</small>}
    {(colleges?.failed || offerings?.failed) && <small role="status">Suggestions are unavailable. You can still enter your details.</small>}
  </>;
}
