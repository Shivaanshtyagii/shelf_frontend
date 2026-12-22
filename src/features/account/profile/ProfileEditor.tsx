"use client";

import Link from "next/link";
import { CollegeVerificationControl, refreshCollegeVerification, useCollegeVerification } from "../CollegeVerification";
import { useState, type FormEvent } from "react";
import { api, message } from "@/lib/api";
import { Feedback } from "@/ui/Feedback";
import { AcademicFields } from "./AcademicFields";
import { usePersonalProfile } from "./usePersonalProfile";
import type { Member, Profile } from "../model";
import { ProfilePhotoEditor } from "./ProfilePhotoEditor";

export function ProfileEditor({ member, children }: { member: Member; children: React.ReactNode }) {
  const { state, error } = useCollegeVerification();
  return <div className="profile-editor stack">
    <header className="row split">
      <div><small className="muted">Account dashboard / Edit profile</small><h1>Edit profile</h1></div>
      <Link className="button secondary" href="/account/dashboard">← Back to dashboard</Link>
    </header>
    <div className="editor-columns">
      <aside className="stack">
        <ProfilePhotoEditor member={member} />
        <section className="panel stack">
          <h2>Verification</h2>
          <div><strong>{member.email}</strong><p className="muted">{member.verified ? "Email verified" : "Verification pending"}</p></div>
          {error && <Feedback error>{error}</Feedback>}
          {state?.code && <CollegeVerificationControl state={state} reset />}
          {state && !state.code && <small>Save your college details to start verification.</small>}
        </section>
      </aside>
      <div className="stack">
        <section className="panel stack"><h2>Public profile</h2>{children}</section>
        <ProfileDetailsForm locked={state?.status === "VERIFIED"} />
      </div>
    </div>
  </div>;
}

function ProfileDetailsForm({ locked }: { locked: boolean }) {
  const [reset, setReset] = useState(0);
  const { profile, setProfile, error } = usePersonalProfile();
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();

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
          graduationYear: optionalNumber("graduationYear"),
          studyYear: optionalNumber("studyYear"),
          shareContactEmail: fields.has("shareContactEmail"),
          shareBio: fields.has("shareBio"),
          shareAcademics: fields.has("shareAcademics"),
          profileVersion: profile.profileVersion,
        },
      });
      setProfile(updated);
      refreshCollegeVerification();
      setNotice({ text: "Profile saved." });
    } catch (error) {
      setNotice({ text: message(error), error: true });
    } finally {
      setSaving(false);
    }
  }

  if (!profile) return <Feedback error={Boolean(error)}>{error ?? "Loading profile…"}</Feedback>;
  return <form key={profile.profileVersion + "-" + reset} onSubmit={save} className="stack">
    <p className="muted">Choose which optional details appear on your public profile.</p>
    <fieldset className="stack" disabled={saving}>
      <legend>Personal info</legend>
      <label>Full name<input name="fullName" autoComplete="name" maxLength={160} defaultValue={profile.fullName ?? ""} /></label>
      <label>Contact email<input name="contactEmail" type="email" autoComplete="email" maxLength={254} defaultValue={profile.contactEmail ?? ""} /></label>
      <label>Mobile number (with country code)<input name="mobileNumber" type="tel" autoComplete="tel" placeholder="+919876543210"
        pattern={"\\+[1-9][0-9]{6,14}"} title="Enter +, the country code and digits without spaces." maxLength={16} defaultValue={profile.mobileNumber ?? ""} /></label>
    <label>About yourself<textarea name="about" rows={4} maxLength={2000} disabled={saving} defaultValue={profile.about ?? ""} /></label>
    </fieldset>
    <fieldset className="stack" disabled={saving}>
      <legend>College info</legend>
      <AcademicFields profile={profile} locked={locked} />
      <label>Semester<input name="semester" type="number" min={1} max={99} defaultValue={profile.semester ?? ""} /></label>
      <label>Graduation year<input name="graduationYear" type="number" min="1900" max="2200" defaultValue={profile.graduationYear ?? ""}/></label>
      <label>Current year of study<input name="studyYear" type="number" min={1} max={99} defaultValue={profile.studyYear ?? ""} /></label>
    </fieldset>
    <fieldset className="stack profile-visibility" disabled={saving}>
      <legend>Public profile visibility</legend>
      <label><input type="checkbox" name="shareContactEmail" defaultChecked={profile.shareContactEmail} /> Show my contact email</label>
      <label><input type="checkbox" name="shareBio" defaultChecked={profile.shareBio} /> Show my bio</label>
      <label><input type="checkbox" name="shareAcademics" defaultChecked={profile.shareAcademics} /> Show my college, course, specialization, year, semester and graduation year</label>
    </fieldset>
    <div className="row editor-save">
      <button type="button" className="secondary" disabled={saving} onClick={() => {
        setReset(value => value + 1);
        setNotice(undefined);
      }}>Discard changes</button>
    <button disabled={saving}>{saving ? "Saving…" : "Save profile"}</button></div>
    {notice && <Feedback error={notice.error}>{notice.text}</Feedback>}
  </form>;
}
