"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api, message } from "@/lib/api";
import { Feedback } from "@/ui/Feedback";
import { AcademicFields } from "./AcademicFields";
import type { Member } from "../model";
import { ProfilePhotoEditor } from "./ProfilePhotoEditor";

type Profile = {
  collegeCode: string | null;
  fullName: string | null;
  contactEmail: string | null;
  mobileNumber: string | null;
  collegeName: string | null;
  course: string | null;
  specialisation: string | null;
  semester: number | null;
  studyYear: number | null;
  about: string | null;
  profileVersion: number;
};

export function ProfileEditor({ member }: { member: Member }) {
  return <><ProfilePhotoEditor member={member} /><ProfileDetailsForm /></>;
}

function ProfileDetailsForm() {
  const [profile, setProfile] = useState<Profile>();
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();

  useEffect(() => {
    const abort = new AbortController();
    api<Profile>("/account/profile", { signal: abort.signal }).then(setProfile).catch(error => {
      if (!abort.signal.aborted) setNotice({ text: message(error), error: true });
    });
    return () => abort.abort();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || saving) return;
    const fields = new FormData(event.currentTarget);
    const optionalNumber = (name: string) => fields.get(name) ? Number(fields.get(name)) : null;
    setSaving(true);
    setNotice(undefined);
    try {
      const updated = await api<Profile>("/account/profile", {
        method: "PUT",
        body: {
          ...Object.fromEntries(fields),
          collegeCode: fields.get("collegeCode") || null,
          semester: optionalNumber("semester"),
          studyYear: optionalNumber("studyYear"),
          profileVersion: profile.profileVersion,
        },
      });
      setProfile(updated);
      setNotice({ text: "Profile saved." });
    } catch (error) {
      setNotice({ text: message(error), error: true });
    } finally {
      setSaving(false);
    }
  }

  if (!profile) return <Feedback error={notice?.error}>{notice?.text ?? "Loading profile…"}</Feedback>;
  return <form key={profile.profileVersion} onSubmit={save} className="stack">
    <p className="muted">All fields below are optional and private. Clear a field and save to remove it.</p>
    <fieldset className="stack" disabled={saving}>
      <legend>Personal info</legend>
      <label>Full name<input name="fullName" autoComplete="name" maxLength={160} defaultValue={profile.fullName ?? ""} /></label>
      <label>Contact email<input name="contactEmail" type="email" autoComplete="email" maxLength={254} defaultValue={profile.contactEmail ?? ""} /></label>
      <label>Mobile number (with country code)<input name="mobileNumber" type="tel" autoComplete="tel" placeholder="+919876543210"
        pattern={"\\+[1-9][0-9]{6,14}"} title="Enter +, the country code and digits without spaces." maxLength={16} defaultValue={profile.mobileNumber ?? ""} /></label>
    </fieldset>
    <fieldset className="stack" disabled={saving}>
      <legend>College info</legend>
      <AcademicFields profile={profile} />
      <label>Semester<input name="semester" type="number" min={1} max={99} defaultValue={profile.semester ?? ""} /></label>
      <label>Current year of study<input name="studyYear" type="number" min={1} max={99} defaultValue={profile.studyYear ?? ""} /></label>
    </fieldset>
    <label>About yourself<textarea name="about" rows={4} maxLength={2000} disabled={saving} defaultValue={profile.about ?? ""} /></label>
    <button disabled={saving}>{saving ? "Saving…" : "Save profile"}</button>
    {notice && <Feedback error={notice.error}>{notice.text}</Feedback>}
  </form>;
}
