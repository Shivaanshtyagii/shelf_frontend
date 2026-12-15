import { branchChoices, useAcademicOfferings } from "@/features/account/profile/academic-offerings";
import { ProfileCombobox } from "@/features/account/profile/ProfileCombobox";

export function ListingBranchField({ collegeCode, value, onChange, disabled }: {
  collegeCode?: string | null;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  const offerings = useAcademicOfferings(collegeCode);
  return <>
    <ProfileCombobox label="Branch or specialisation (optional)" name="branch" value={value}
      maxLength={160} disabled={disabled} choices={branchChoices(offerings?.rows ?? [], value).slice(0, 12)}
      onChange={onChange} onSelect={choice => onChange(choice.label)} />
    {offerings && !offerings.rows.length && <small role="status">
      Branch suggestions are unavailable for this college. You can type the branch.
    </small>}
  </>;
}
