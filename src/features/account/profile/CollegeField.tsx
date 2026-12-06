import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { ProfileCombobox } from "./ProfileCombobox";

type College = { code: string; name: string; district: string; state: string };
export function useSuggestions<T>(url: string | null, delay = 0) {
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

export function CollegeField({ name, code, locked, onChange }: {
  name: string; code: string; locked?: boolean; onChange: (name: string, code: string) => void;
}) {
  const term = name.trim();
  const colleges = useSuggestions<College>(!code && term.length >= 2
    ? "/institutions/catalog?" + new URLSearchParams({ q: term }) : null, 180);
  return <>
    <input type="hidden" name="collegeCode" value={code} />
    {locked ? <label>College or university<input name="collegeName" value={name} readOnly /></label> :
      <ProfileCombobox label="College or university" name="collegeName" maxLength={200} value={name}
        choices={(colleges?.rows ?? []).map(row => ({ key: row.code, label: row.name, detail: [row.district, row.state].filter(Boolean).join(", ") }))}
        onChange={value => onChange(value, "")} onSelect={row => onChange(row.label, row.key)} />}
    {colleges?.failed && <small role="alert">College suggestions could not load. Try searching again.</small>}
  </>;
}
