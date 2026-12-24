"use client";

import { buddyReact } from "@/ui/StudyBuddyMascot";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, message } from "@/lib/api";
import { scanUpload } from "@/lib/client-moderation";
import { uploadAsset } from "@/lib/upload-asset";
import { UploadProgress } from "@/ui/UploadProgress";
import { Feedback } from "@/ui/Feedback";
import type { Member } from "../model";
import { profilePhotoChanged } from "../session";
import { DashboardPortrait } from "./DashboardPortrait";

async function preparePhoto(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(320, side);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image processing unavailable");
    context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side,
      0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Image encoding failed");
    return new File([blob], "profile.png", { type: "image/png" });
  } finally {
    bitmap.close();
  }
}

export function ProfilePhotoEditor({ member, compact = false }: { member: Member; compact?: boolean }) {
  const picker = useRef<HTMLInputElement>(null);
  const choose = () => picker.current?.click();
  const [photoId, setPhotoId] = useState(member.photoAssetId);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<string>();
  const [percent, setPercent] = useState<number>();
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();

  useEffect(() => {
    if (!file) { setPreview(undefined); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || saving) return;
    const form = event.currentTarget;
    setSaving(true);
    setNotice(undefined);
    try {
      const photo = await preparePhoto(file).catch(() => { throw new Error("Choose a readable JPEG or PNG photo."); });
      setNotice({ text: "Scanning photo…", error: false });
      const scan = await scanUpload(photo);
      const assetId = await uploadAsset(photo, "PHOTO", (loaded, total) => setPercent(Math.floor(100 * loaded / total)), scan);
      setPercent(undefined);
      const result = await api<{status?: string} | undefined>("/account/profile/photo", { method: "PUT", body: { assetId, clientFlagHint: scan.clientFlagHint } });
      if (result?.status === "PENDING_REVIEW") {
        setFile(undefined);
        form.reset();
        buddyReact("alert");
        setNotice({ text: "Photo sent for review.", error: false });
        return;
      }
      buddyReact("encouraging");
      setPhotoId(assetId);
      setFile(undefined);
      form.reset();
      window.dispatchEvent(new Event(profilePhotoChanged));
      setNotice({ text: "Profile photo saved." });
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : message(error), error: true });
    } finally { setSaving(false); setPercent(undefined); }
  }

  return <form className={compact ? "dashboard-photo" : "panel stack photo-editor"} id="profile-picture" onSubmit={save}>
    <DashboardPortrait photoId={photoId} name={member.displayName} preview={preview} onChange={choose} disabled={saving || !member.verified} />
    {!compact && <><h2>{member.displayName}</h2>
    <button type="button" className="secondary" onClick={choose} disabled={saving || !member.verified} aria-describedby="profile-photo-help">Change photo</button></>}
    <input ref={picker} hidden aria-label="Profile photo" id="profile-photo" type="file" accept="image/jpeg,image/png" disabled={saving || !member.verified}
      aria-describedby="profile-photo-help" onChange={event => {
        const selected = event.target.files?.[0];
        setNotice(undefined);
        if (selected && (!["image/jpeg", "image/png"].includes(selected.type) || selected.size > 8_000_000 || !selected.size)) {
          setFile(undefined);
          event.target.value = "";
          setNotice({ text: "Choose a JPEG or PNG photo up to 8 MB.", error: true });
        } else setFile(selected);
      }} />
    <small hidden={compact && member.verified} id="profile-photo-help">{member.verified ? "JPEG or PNG, up to 8 MB." : "Verify your email to upload a photo."}</small>
    {file && <button disabled={saving}>{saving ? "Saving photo…" : "Save photo"}</button>}
    {file && <button className="secondary" type="button" disabled={saving} onClick={() => {
      setFile(undefined);
      if (picker.current) picker.current.value = "";
      setNotice(undefined);
    }}>Cancel</button>}
    {saving && <UploadProgress label={percent === undefined || percent === 100 ? "Preparing or saving photo…" : "Uploading photo…"} percent={percent === 100 ? undefined : percent} />}
    {notice && <Feedback error={notice.error}>{notice.text}</Feedback>}
  </form>;
}
