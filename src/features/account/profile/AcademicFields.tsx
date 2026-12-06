import { useState } from "react";
import { CollegeField, useSuggestions } from "./CollegeField";
import { ProfileCombobox } from "./ProfileCombobox";

type Offering = { degree: string; branch: string; alias: string | null };
type Values = { collegeName: string | null; collegeCode?: string | null; course: string | null; specialisation: string | null };

const degreeNames: Record<string, string> = {
  "B.Tech": "Bachelor of Technology", "M.Tech": "Master of Technology",
  "B.S.": "Bachelor of Science", MBA: "Master of Business Administration",
  "B.Arch": "Bachelor of Architecture", "B.Plan": "Bachelor of Planning",
  "B.Des": "Bachelor of Design", "Integrated B.Sc + M.Sc": "Integrated Master of Science MSc",
};

function normalize(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

export function AcademicFields({ profile, locked }: { profile: Values; locked?: boolean }) {
  const [college, setCollege] = useState(profile.collegeName ?? "");
  const [code, setCode] = useState(profile.collegeCode ?? "");
  const [degree, setDegree] = useState(profile.course ?? "");
  const [branch, setBranch] = useState(profile.specialisation ?? "");
  const offerings = useSuggestions<Offering>(code
    ? "/institutions/catalog/" + encodeURIComponent(code) + "/offerings" : null);
  const rows = offerings?.rows ?? [];
  const degrees = [...new Set(rows.map(row => row.degree))];
  const branches = rows.filter(row => row.branch && normalize(row.degree) === normalize(degree));
  function changeCollege(value: string, nextCode: string) {
    if (value !== college || nextCode !== code) { setDegree(""); setBranch(""); }
    setCollege(value);
    setCode(nextCode);
  }
  function changeDegree(value: string) {
    if (value !== degree) setBranch("");
    setDegree(value);
  }

  return <>
    <CollegeField name={college} code={code} locked={locked} onChange={changeCollege} />
    <ProfileCombobox label="Course or degree" name="course" value={degree} maxLength={120}
      choices={degrees.filter(value => normalize(value + " " + (degreeNames[value] ?? "")).includes(normalize(degree))).map(value => ({ key: value, label: value }))}
      onChange={changeDegree} onSelect={row => changeDegree(row.label)} />
    <ProfileCombobox label="Branch or specialisation" name="specialisation" value={branch} maxLength={160}
      choices={branches.filter(row => normalize(row.branch).includes(normalize(branch)) || normalize(row.alias ?? "").includes(normalize(branch)))
        .map(row => ({ key: row.branch, label: row.branch }))}
      onChange={setBranch} onSelect={row => setBranch(row.label)} />
    {offerings && !offerings.failed && !rows.length && <small role="status">Course suggestions aren’t available for this college yet. You can enter your course and branch.</small>}
    {offerings?.failed && <small role="status">Suggestions are unavailable. You can still enter your details.</small>}
  </>;
}
