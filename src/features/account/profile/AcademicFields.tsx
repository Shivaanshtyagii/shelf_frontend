import { useState } from "react";
import { CollegeField } from "./CollegeField";
import { ProfileCombobox } from "./ProfileCombobox";

import { branchChoices, normalizeAcademicName, useAcademicOfferings } from "./academic-offerings";
type Values = { collegeName: string | null; collegeCode?: string | null; course: string | null; specialisation: string | null };

const degreeNames: Record<string, string> = {
  "B.Tech": "Bachelor of Technology", "M.Tech": "Master of Technology",
  "B.S.": "Bachelor of Science", MBA: "Master of Business Administration",
  "B.Arch": "Bachelor of Architecture", "B.Plan": "Bachelor of Planning",
  "B.Des": "Bachelor of Design", "Integrated B.Sc + M.Sc": "Integrated Master of Science MSc",
};

export function AcademicFields({ profile, locked }: { profile: Values; locked?: boolean }) {
  const [college, setCollege] = useState(profile.collegeName ?? "");
  const [code, setCode] = useState(profile.collegeCode ?? "");
  const [degree, setDegree] = useState(profile.course ?? "");
  const [branch, setBranch] = useState(profile.specialisation ?? "");
  const offerings = useAcademicOfferings(code);
  const rows = offerings?.rows ?? [];
  const degrees = [...new Set(rows.map(row => row.degree))];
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
      choices={degrees.filter(value => normalizeAcademicName(value + " " + (degreeNames[value] ?? "")).includes(normalizeAcademicName(degree))).map(value => ({ key: value, label: value }))}
      onChange={changeDegree} onSelect={row => changeDegree(row.label)} />
    <ProfileCombobox label="Branch or specialisation" name="specialisation" value={branch} maxLength={160}
      choices={branchChoices(rows, branch, degree)}
      onChange={setBranch} onSelect={row => setBranch(row.label)} />
    {offerings && !offerings.failed && !rows.length && <small role="status">Course suggestions aren’t available for this college yet. You can enter your course and branch.</small>}
    {offerings?.failed && <small role="status">Suggestions are unavailable. You can still enter your details.</small>}
  </>;
}
