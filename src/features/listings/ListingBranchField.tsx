import { useState } from "react";
import { branchChoices, useAcademicOfferings } from "@/features/account/profile/academic-offerings";
import { ProfileCombobox } from "@/features/account/profile/ProfileCombobox";

export function ListingBranchField({ collegeCode, value, onChange, disabled }: {
  collegeCode?: string | null;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  const [custom, setCustom] = useState(false);
  const offerings = useAcademicOfferings(collegeCode);
  if (custom) return <div className="stack">
    <label>Custom branch or specialisation<input name="branch" required maxLength={160}
      disabled={disabled} value={value} onChange={event => onChange(event.target.value)} /></label>
    <button type="button" className="text-button" disabled={disabled} onClick={() => setCustom(false)}>Use branch suggestions</button>
  </div>;
  const choices = branchChoices(offerings?.rows ?? [], value).slice(0, 12);
  return <>
    <ProfileCombobox required label="Branch or specialisation" name="branch" value={value}
      maxLength={160} disabled={disabled} choices={[...choices, { key: "custom-branch", label: "Other", detail: "Enter a custom branch" }]}
      onChange={onChange} onSelect={choice => {
        if (choice.key === "custom-branch") setCustom(true);
        else onChange(choice.label);
      }} />
    {offerings && !offerings.rows.length && <small role="status">
      Branch suggestions are unavailable for this college. You can type the branch.
    </small>}
  </>;
}
