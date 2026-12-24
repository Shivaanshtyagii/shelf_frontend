"use client";

import { buddyReact } from "@/ui/StudyBuddyMascot";

import { CollegeVerificationControl, useCollegeVerification } from "@/features/account/CollegeVerification";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { api, message } from "@/lib/api";
import { materialTypes, scopeLabels, type Listing, type Scope } from "./model";
import { UploadProgress, type ProgressState } from "@/ui/UploadProgress";
import { Feedback } from "@/ui/Feedback";
import { ListingMedia, SelectedMedia } from "./ListingMedia";
import { ExploreFields } from "./ExploreFields";
import { ListingBranchField } from "./ListingBranchField";
import { MarketplaceCategoryFields } from "./MarketplaceCategoryFields";
import { itemConditions, saleTypes, useMarketplaceCatalog } from "./marketplace";
import { PickupLocation } from "./PickupLocation";
import { makePdf } from "./pdf";
import { scanUpload, type ClientModeration } from "@/lib/client-moderation";
import { uploadFile } from "./upload-file";

const allTypes = Object.entries(materialTypes);
const isSemesterPaper = (type?: string | null) => type === "MID_SEM" || type === "END_SEM";
const exploreTypes = allTypes.filter(([key]) => !isSemesterPaper(key));

export function ListingForm({ storageEnabled, original }: { storageEnabled: boolean; original?: Listing }) {
  const [scope, setScope] = useState<Scope>(original?.scope ?? "EXPLORE");
  const [materialType, setMaterialType] = useState<string>(original?.scope === "EXPLORE" && isSemesterPaper(original.materialType) ? "" : original?.materialType ?? "");
  const [branch, setBranch] = useState(original?.branch ?? "");
  const [selling, setSelling] = useState((original?.priceMinor ?? 0) > 0);
  const [listing, setListing] = useState(original);
  const [files, setFiles] = useState<File[]>([]);
  const [removed, setRemoved] = useState(false);
  const [location, setLocation] = useState<{ address: string; placeId?: string | null }>({ address: original?.pickupLocation ?? "", placeId: original?.pickupPlaceId });
  const [progress, setProgress] = useState<ProgressState>();
  const [notice, setNotice] = useState<{ text: string; error: boolean }>();
  const scans = useRef(new WeakMap<File, ClientModeration>());
  const uploaded = useRef(new WeakMap<File, string>());
  const verification = useCollegeVerification();
  const campusLocked = verification.state?.status !== "VERIFIED";
  const explore = scope === "EXPLORE";
  const campusMaterials = scope === "CAMPUS_MATERIALS";
  const physical = scope === "CAMPUS_MARKETPLACE";
  const { catalog, error: catalogError } = useMarketplaceCatalog(physical && !campusLocked);
  const originalItem = catalog.find(row => row.code === original?.marketplaceItemCode);
  const [saleType, setSaleType] = useState(original?.saleType ?? (original?.priceMinor ? "FIXED_PRICE" : "GIVEAWAY"));
  const existing = !removed && listing?.assetId && (listing.scope === "CAMPUS_MARKETPLACE") === physical;
  const editingPublished = original?.status === "APPROVED";
  const busy = Boolean(progress);
  const [submitting, setSubmitting] = useState<"draft" | "publish">();

  async function select(selection: File[]) {
    if (!selection.length) return;
    setNotice(undefined);
    setProgress({ label: "Preparing attachment…" });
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
    } finally { setProgress(undefined); }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || (scope !== "EXPLORE" && campusLocked)) return;
    const publish = editingPublished || ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === "publish";
    setSubmitting(publish ? "publish" : "draft");
    const values = new FormData(event.currentTarget);
    setProgress({ label: "Checking listing details…" });
    setNotice(undefined);
    try {
      const topics = values.getAll("topics").map(value => String(value).trim());
      if (explore && new Set(topics.map(topic => topic.toLowerCase())).size !== topics.length) {
        throw new Error("Choose each topic only once.");
      }
      if (!physical && materialType === "OTHER" && !String(values.get("customMaterialType") ?? "").trim()) {
        throw new Error("Enter a custom material type.");
      }
      if (campusMaterials && !branch.trim()) throw new Error("Enter a branch for the material.");
      if (campusMaterials && !files.length && !existing) throw new Error("Attach the notes as a PDF or images.");
      if (files.length && !storageEnabled) throw new Error(campusMaterials
        ? "Cloud uploads are unavailable. Try again later to upload notes."
        : "Cloud uploads are unavailable. Remove the attachment to save details only.");
      if (publish && !files.length && !existing) throw new Error("Choose an attachment before creating the listing.");
      if (files.length) {
        setProgress({ label: "Checking title and description…" });
        await api("/listings/check-text", { method: "POST", body: {
          title: values.get("title"), description: values.get("description"),
        } });
      }
      const ids: string[] = [];
      const clientModerationSignals: ClientModeration[] = [];
      for (const [index, file] of files.entries()) {
        const label = "Scanning for explicit content…";
        setProgress({ label, detail: physical ? `Photo ${index + 1} of ${files.length}` : "Preparing PDF scan" });
        const result = scans.current.get(file) ?? await scanUpload(file, (page, count) => {
          setProgress({ label, detail: `Checking sample page ${page} of ${count}` });
        });
        scans.current.set(file, result);
        clientModerationSignals.push(result);
      }
      const pending = files.filter(file => !uploaded.current.has(file));
      const totalBytes = pending.reduce((sum, file) => sum + file.size, 0);
      let completedBytes = 0;
      for (const [index, file] of pending.entries()) {
        const label = physical ? "Uploading photos…" : "Uploading PDF…";
        let detail = physical ? `Photo ${index + 1} of ${pending.length}` : undefined;
        const report = (loaded: number, total: number) => {
          const sent = completedBytes + file.size * (loaded / total);
          const percent = Math.min(100, Math.floor(100 * sent / totalBytes));
          setProgress({ label, percent, detail: percent === 100 ? "Waiting for upload confirmation…" : detail });
        };
        report(0, file.size);
        const id = await uploadFile(file, physical, {
          onPart: (part, count) => {
            detail = `Part ${part} of ${count}`;
            setProgress(current => current && { ...current, detail });
          },
          onProgress: report,
          onChecking: () => setProgress({ label: "Verifying uploaded PDF…" }),
        }, scans.current.get(file));
        uploaded.current.set(file, id);
        completedBytes += file.size;
      }
      ids.push(...files.map(file => uploaded.current.get(file)!));
      setProgress({ label: editingPublished ? "Saving changes…" : publish ? "Creating listing…" : "Saving draft…" });
      const next = await api<Listing>(listing ? "/listings/" + listing.id : "/listings", {
        method: listing ? "PUT" : "POST",
        body: { scope, branch: campusMaterials ? branch.trim() : undefined,
          examName: explore ? values.get("examName") : null, topics: explore ? topics : null,
          semester: values.get("semester") ? Number(values.get("semester")) : null,
          itemCondition: values.get("itemCondition") || null, materialType: physical ? null : materialType, customMaterialType: !physical && materialType === "OTHER" ? values.get("customMaterialType") : null, title: values.get("title"), subject: physical ? undefined : values.get("subject"),
          marketplaceItemCode: physical ? values.get("item") || original?.marketplaceItemCode || null : null,
          brandModel: physical ? values.get("brandModel") : null, saleType: physical ? saleType : null,
          description: values.get("description"), priceMinor: Math.round(Number(values.get("price")) * 100),
          pickupLocation: physical ? location.address : null, pickupPlaceId: physical ? location.placeId : null, assetId: ids[0] ?? (existing ? listing?.assetId : null),
          clientModerationSignals, extraPhotoIds: ids.length ? ids.slice(1) : undefined, revision: listing?.revision ?? 0, publish },
      });
      buddyReact(next.status === "PENDING" ? "alert" : "encouraging");
      setListing(next);
      setFiles([]);
      setRemoved(false);
      setNotice({ text: next.status === "PENDING" ? "Checking upload…" : editingPublished ? "Changes saved." : publish ? "Listing published." : "Draft saved.", error: false });
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : message(error), error: true });
    } finally { setSubmitting(undefined); setProgress(undefined); }
  }

  if (listing && !editingPublished && !["DRAFT", "REJECTED"].includes(listing.status)) return <div className="stack">
    <p>{listing.status === "APPROVED" ? "Listing published." : listing.status === "PENDING" ? "Checking upload. You can follow its status in My Stuff." : "This listing is closed for editing."}</p>
    <Link href="/my-stuff">Go to My Stuff</Link></div>;
  return <form className="stack narrow" onSubmit={save}>
    <fieldset disabled={busy || editingPublished} className="destinations"><legend>Where to list</legend>
      {Object.entries(scopeLabels).map(([key, name]) => {
        const destination = key as Scope;
        const locked = destination !== "EXPLORE" && campusLocked;
        return <div key={key} className={scope === key ? "selected" : ""}>
          {locked && verification.state?.code ? <CollegeVerificationControl state={verification.state} label={name + " · 🔒 Verify college"} /> :
            locked && verification.state ? <Link href="/account">🔒 {name} · Set college</Link> :
            <button type="button" aria-pressed={scope === key} disabled={locked} onClick={() => {
              if (physical !== (destination === "CAMPUS_MARKETPLACE")) setFiles([]);
              if (destination === "EXPLORE" && isSemesterPaper(materialType)) setMaterialType("");
              setScope(destination);
            }}>{destination === "EXPLORE" ? "🌐 Explore (Public) · Open to all" : (destination === "CAMPUS_MATERIALS" ? "📚 " : "🏪 ") + name}</button>}
        </div>;
      })}
    </fieldset>
    {verification.error && <Feedback error>{verification.error}</Feedback>}
    {verification.state && campusLocked && <div className="row"><span>Verify your college to publish campus listings.</span>
      <CollegeVerificationControl state={verification.state} label="Verify now" /></div>}
    <label>{physical ? "Product name" : "Title"}<input name="title" required maxLength={120} disabled={busy} defaultValue={original?.title} /></label>
    {!physical && <label>Material type<select name="materialType" required disabled={busy} value={materialType} onChange={event => setMaterialType(event.target.value)}>
      <option value="" disabled>Choose a material type</option>
      {(explore ? exploreTypes : allTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>}
    {!physical && materialType === "OTHER" && <label>Custom material type<input name="customMaterialType" required
      maxLength={80} disabled={busy} defaultValue={original?.customMaterialType ?? ""} /></label>}
    {explore && <ExploreFields original={original} disabled={busy} />}
    {campusMaterials && <label>Subject<input name="subject" required disabled={busy} maxLength={80} defaultValue={original?.subject} /></label>}
    {campusMaterials && <ListingBranchField collegeCode={campusLocked ? null : verification.state?.code}
      value={branch} onChange={setBranch} disabled={busy || campusLocked} />}
    {campusMaterials && <label>Semester<input required disabled={busy} type="number" min="1" max="99" name="semester" defaultValue={original?.semester ?? ""} /></label>}
    {physical && <fieldset className="panel stack" disabled={busy || campusLocked}>
      <legend>Marketplace details</legend>
      {catalog.length > 0 && <MarketplaceCategoryFields key={originalItem?.code ?? "new"} catalog={catalog}
        initial={originalItem && { category: originalItem.category, subcategory: originalItem.subcategory, item: originalItem.code }} />}
      {catalogError && <Feedback error>Marketplace categories are unavailable.</Feedback>}
      <label>Brand or model (optional)<input name="brandModel" maxLength={100} defaultValue={original?.brandModel ?? ""} /></label>
      <label>Item condition<select name="itemCondition" defaultValue={original?.itemCondition ?? ""}>
        <option value="">Select condition (optional)</option>
        {Object.entries(itemConditions).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
      </select></label>
      <label>Listing type<select value={saleType} onChange={event => setSaleType(event.target.value as typeof saleType)}>
        {Object.entries(saleTypes).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
      </select></label>
    </fieldset>}
    {!physical && <fieldset className="material-pricing" disabled={busy}>
      <legend>Pricing</legend>
      <label><input type="radio" name="pricing" checked={!selling} onChange={() => setSelling(false)} /> Free</label>
      <label><input type="radio" name="pricing" checked={selling} onChange={() => setSelling(true)} /> Sell</label>
    </fieldset>}
    {(physical ? saleType !== "GIVEAWAY" : selling) && <label>Price in ₹
      <input name="price" type="number" required min="0.01" max="100000" step="0.01" disabled={busy}
        defaultValue={original?.priceMinor ? original.priceMinor / 100 : ""} /></label>}
    {physical && <PickupLocation value={location} onChange={setLocation} disabled={busy} />}
    <label>Description<textarea name="description" rows={4} required maxLength={2000} disabled={busy} defaultValue={original?.description} /></label>
    <label>{physical ? "Product photos" : "Notes (PDF or images)"}<input type="file" multiple disabled={busy}
      accept={physical ? "image/jpeg,image/png" : "application/pdf,image/jpeg,image/png,image/webp"}
      onChange={event => { const selected = Array.from(event.target.files ?? []); event.target.value = ""; void select(selected); }} /></label>
    {files.length > 0 ? <SelectedMedia files={files} photos={physical} /> : existing && listing && <ListingMedia listing={listing} />}
    {(files.length > 0 || existing) && <button type="button" disabled={busy} className="secondary"
      onClick={() => { setFiles([]); setRemoved(true); }}>Remove attachment</button>}
    {!storageEnabled && <p className="muted">Cloud uploads are unavailable.{campusMaterials ? " Try again later to upload notes." : " You can save the listing details as a draft."}</p>}
    <div className="row">{!editingPublished && <button className="secondary" disabled={busy || (scope !== "EXPLORE" && campusLocked)} type="submit" value="draft">{busy && submitting === "draft" ? "Saving…" : "Save draft"}</button>}
      <button disabled={busy || (scope !== "EXPLORE" && campusLocked)} type="submit" value="publish">{busy && submitting === "publish" ? "Submitting…" : editingPublished ? "Save changes" : "Create listing"}</button></div>
    {progress && <UploadProgress floating {...progress} />}
    {notice && <Feedback error={notice.error}>{notice.text} {listing && <Link href={listing.status === "DRAFT" ? "/my-stuff?tab=drafts" : "/my-stuff"}>My Stuff</Link>}</Feedback>}
  </form>;
}
