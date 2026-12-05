"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { api, message } from "@/lib/api";
import { scopeLabels, type Listing, type Scope } from "./model";
import { Feedback } from "@/ui/Feedback";
import { ListingMedia, SelectedMedia } from "./ListingMedia";
import { PickupLocation } from "./PickupLocation";
import { makePdf } from "./pdf";
import { uploadFile } from "./upload-file";

export function ListingForm({ storageEnabled, original }: { storageEnabled: boolean; original?: Listing }) {
  const [scope, setScope] = useState<Scope>(original?.scope ?? "EXPLORE");
  const [listing, setListing] = useState(original);
  const [files, setFiles] = useState<File[]>([]);
  const [removed, setRemoved] = useState(false);
  const [location, setLocation] = useState<{ address: string; placeId?: string | null }>({ address: original?.pickupLocation ?? "", placeId: original?.pickupPlaceId });
  const [progress, setProgress] = useState("");
  const [notice, setNotice] = useState<{ text: string; error: boolean }>();
  const uploaded = useRef(new WeakMap<File, string>());
  const physical = scope === "CAMPUS_MARKETPLACE";
  const existing = !removed && listing?.assetId && (listing.scope === "CAMPUS_MARKETPLACE") === physical;
  const busy = Boolean(progress);

  async function select(selection: File[]) {
    if (!selection.length) return;
    setNotice(undefined);
    setProgress("Preparing attachment…");
    try {
      if (physical) {
        if (selection.length > 12 || selection.some(f => !["image/jpeg", "image/png"].includes(f.type) || f.size > 8_000_000))
          throw new Error("Choose up to 12 JPEG or PNG photos, each under 8 MB.");
      } else if (!(selection.length === 1 && selection[0].type === "application/pdf")) {
        if (selection.length > 200 || selection.some(f => !["image/jpeg", "image/png", "image/webp"].includes(f.type)))
          throw new Error("Choose one PDF or up to 200 JPEG, PNG or WebP pages.");
        if (selection.some(file => file.size > 16 * 1024 ** 2) || selection.reduce((sum, file) => sum + file.size, 0) > 256 * 1024 ** 2)
          throw new Error("Choose images under 16 MiB each and 256 MiB in total.");
        selection = [await makePdf(selection)];
      }
      if (!physical && selection[0].size > 256 * 1024 ** 2) throw new Error("Choose a PDF under 256 MiB.");
      setFiles(selection);
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "Could not prepare these files.", error: true });
    } finally { setProgress(""); }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const publish = ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === "publish";
    const values = new FormData(event.currentTarget);
    setProgress("Saving…");
    setNotice(undefined);
    try {
      if (files.length && !storageEnabled) throw new Error("Cloud uploads are unavailable. Remove the attachment to save details only.");
      if (publish && !files.length && !existing) throw new Error("Choose an attachment before creating the listing.");
      const ids: string[] = [];
      for (const file of files) {
        let id = uploaded.current.get(file);
        if (!id) {
          id = await uploadFile(file, physical, setProgress);
          uploaded.current.set(file, id);
        }
        ids.push(id);
      }
      const next = await api<Listing>(listing ? "/listings/" + listing.id : "/listings", {
        method: listing ? "PUT" : "POST",
        body: { scope, title: values.get("title"), subject: physical ? undefined : values.get("subject"),
          description: values.get("description"), priceMinor: Math.round(Number(values.get("price")) * 100),
          pickupLocation: physical ? location.address : null, pickupPlaceId: physical ? location.placeId : null, assetId: ids[0] ?? (existing ? listing?.assetId : null),
          extraPhotoIds: ids.length ? ids.slice(1) : undefined, revision: listing?.revision ?? 0, publish },
      });
      setListing(next);
      setFiles([]);
      setRemoved(false);
      setNotice({ text: publish ? "Listing published." : "Draft saved.", error: false });
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : message(error), error: true });
    } finally { setProgress(""); }
  }

  if (listing && !["DRAFT", "REJECTED"].includes(listing.status)) return <div className="stack">
    <p>{listing.status === "APPROVED" ? "Listing published." : "This listing is closed for editing."}</p>
    <Link href="/my-stuff">Go to My Stuff</Link></div>;
  return <form className="stack narrow" onSubmit={save}>
    <label>Where to list<select disabled={busy} value={scope} onChange={event => {
      const next = event.target.value as Scope;
      if (physical !== (next === "CAMPUS_MARKETPLACE")) setFiles([]);
      setScope(next);
    }}>{Object.entries(scopeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    <label>{physical ? "Product name" : "Title"}<input name="title" required maxLength={120} disabled={busy} defaultValue={original?.title} /></label>
    {!physical && <label>Subject<input name="subject" required disabled={busy} maxLength={80} defaultValue={original?.subject} /></label>}
    <label>Price in ₹ (optional)<input name="price" type="number" min="0" max="100000" step="0.01" disabled={busy}
      defaultValue={original?.priceMinor ? original.priceMinor / 100 : ""} /><small>Set a price if you want to sell.</small></label>
    {physical && <PickupLocation value={location} onChange={setLocation} disabled={busy} />}
    <label>Description<textarea name="description" rows={4} required maxLength={2000} disabled={busy} defaultValue={original?.description} /></label>
    <label>{physical ? "Product photos" : "Notes (PDF or images)"}<input type="file" multiple disabled={busy}
      accept={physical ? "image/jpeg,image/png" : "application/pdf,image/jpeg,image/png,image/webp"}
      onChange={event => { const selected = Array.from(event.target.files ?? []); event.target.value = ""; void select(selected); }} /></label>
    {files.length > 0 ? <SelectedMedia files={files} photos={physical} /> : existing && listing && <ListingMedia listing={listing} />}
    {(files.length > 0 || existing) && <button type="button" disabled={busy} className="secondary"
      onClick={() => { setFiles([]); setRemoved(true); }}>Remove attachment</button>}
    {!storageEnabled && <p className="muted">Cloud uploads are unavailable. You can save the listing details as a draft.</p>}
    <div className="row"><button className="secondary" disabled={busy} type="submit" value="draft">Save draft</button>
      <button disabled={busy} type="submit" value="publish">Create listing</button></div>
    {progress && <Feedback>{progress}</Feedback>}
    {notice && <Feedback error={notice.error}>{notice.text} {listing && <Link href="/my-stuff">My Stuff</Link>}</Feedback>}
  </form>;
}
