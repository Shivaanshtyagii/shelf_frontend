"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useCollegeVerification } from "@/features/account/CollegeVerification";
import { materialTypes, type Listing } from "@/features/listings/model";
import { uploadFile } from "@/features/listings/upload-file";
import { api, ApiError, message } from "@/lib/api";
import { Feedback } from "@/ui/Feedback";
import { bulkMaterialTypes, listingBody, listingKey, metadataProblem, pdfProblem, referenceDescription, suggestMetadata, type BulkMetadata, type BulkMaterialType } from "./bulk-pdf";

type Row = { id: string; file: File; fields: BulkMetadata; selected: boolean; needsReview: boolean; listing?: Listing;
  state?: "draft" | "published" | "pending" | "failed" | "check" | "duplicate"; note?: string };
const sourcePath = (file: File) => file.webkitRelativePath || file.name;
const fileKey = (file: File) => JSON.stringify([sourcePath(file), file.size, file.lastModified]);
const canEdit = (row: Row) => !row.listing && row.state !== "check";
const PAGE = 25;

async function existingKeys() {
  const keys = new Set<string>();
  for (const drafts of [true, false]) {
    for (let page = 0; ; page++) {
      const query = new URLSearchParams({ scope: "CAMPUS_MATERIALS", drafts: String(drafts), page: String(page) });
      const items = await api<Listing[]>("/listings/mine?" + query);
      for (const item of items.slice(0, 20)) keys.add(listingKey(item));
      if (items.length <= 20) break;
    }
  }
  return keys;
}

export function BulkPdfImporter({ storageEnabled }: { storageEnabled: boolean }) {
  const college = useCollegeVerification();
  const [rows, setRows] = useState<Row[]>([]);
  const [branch, setBranch] = useState("");
  const [page, setPage] = useState(0);
  const [progress, setProgress] = useState("");
  const [notice, setNotice] = useState("");
  const [publishConfirmed, setPublishConfirmed] = useState(false);
  const [rights, setRights] = useState(false);
  const stop = useRef(false);
  const running = useRef(false);
  const active = Boolean(progress);
  const canUpload = storageEnabled && college.state?.status === "VERIFIED" && Boolean(college.state.code);

  function add(files: FileList | null) {
    if (!files || running.current) return;
    const accepted = [...files].filter(file => !pdfProblem(file));
    const ignored = files.length - accepted.length;
    setRows(old => {
      const map = new Map(old.map(row => [row.id, row]));
      for (const file of accepted) {
        const id = fileKey(file);
        if (!map.has(id)) map.set(id, { id, file, ...suggestMetadata(file), selected: false });
      }
      return [...map.values()];
    });
    setPublishConfirmed(false);
    setRights(false);
    setNotice(ignored ? `Ignored ${ignored} non-PDF, empty, or oversized file(s).` : "");
  }

  function patch(id: string, next: Partial<Row>) {
    setRows(old => old.map(row => row.id === id ? { ...row, ...next } : row));
  }

  async function run(mode: "draft" | "publish") {
    if (running.current || !canUpload || !rights || (mode === "publish" && !publishConfirmed)) return;
    const batch = rows.filter(row => row.selected && (mode === "draft"
      ? canEdit(row) && !metadataProblem(row.fields)
      : row.state === "draft" && row.listing));
    if (!batch.length) return;
    running.current = true;
    stop.current = false;
    setPublishConfirmed(false);
    setNotice("");
    setProgress(mode === "draft" ? "Checking your existing listings…" : "Checking your selected drafts…");
    let done = 0, held = 0;
    try {
      const keys = mode === "draft" ? await existingKeys() : new Set<string>();
      for (const [index, row] of batch.entries()) {
        if (stop.current) break;
        const prefix = `${index + 1}/${batch.length}: ${row.fields.title}`;
        setProgress(prefix);
        let saving = false;
        const key = listingKey(row.fields);
        try {
          if (mode === "draft") {
            if (keys.has(key)) {
              patch(row.id, { selected: false, state: "duplicate", note: "Matching listing already exists. Not uploaded." });
              held++;
              continue;
            }
            const file = row.file.type === "application/pdf" ? row.file : new File([row.file], row.file.name, { type: "application/pdf" });
            const assetId = await uploadFile(file, false, stage => setProgress(prefix + " · " + stage),
              (loaded, total) => setProgress(prefix + (total ? ` · ${Math.floor(100 * loaded / total)}%` : "")));
            saving = true;
            const draft = await api<Listing>("/listings", { method: "POST", body: listingBody(row.fields, assetId, false, 0) });
            keys.add(key);
            if (draft.status !== "DRAFT") {
              patch(row.id, { listing: draft, selected: false, state: "check", note: "Unexpected listing status. Check My Stuff before continuing." });
              held++;
              break;
            }
            patch(row.id, { listing: draft, selected: false, state: "draft", note: "Draft saved" });
          } else {
            const current = await api<Listing>("/listings/" + encodeURIComponent(row.listing!.id));
            if (current.status !== "DRAFT" || current.scope !== "CAMPUS_MATERIALS" ||
                current.revision !== row.listing!.revision || !current.assetId) {
              patch(row.id, { selected: false, state: "check", note: "This draft changed. Review it in My Stuff." });
              held++;
              continue;
            }
            saving = true;
            const result = await api<Listing>("/listings/" + encodeURIComponent(current.id), {
              method: "PUT", body: listingBody(row.fields, current.assetId, true, current.revision),
            });
            const state = result.status === "APPROVED" ? "published" : result.status === "PENDING" ? "pending" : "check";
            patch(row.id, { listing: result, selected: false, state, note: state === "published"
              ? "Published" : state === "pending" ? "Pending approval" : "Check listing status in My Stuff." });
            if (state === "check") { held++; continue; }
          }
          done++;
        } catch (error) {
          const status = error instanceof ApiError ? error.status : undefined;
          const uncertain = saving && (!status || status >= 500);
          if (uncertain) keys.add(key);
          patch(row.id, { selected: false, state: uncertain ? "check" : mode === "draft" ? "failed" : "draft",
            note: uncertain ? "Save outcome unknown. Check My Stuff before retrying."
              : error instanceof Error ? error.message : message(error) });
          held++;
          if (uncertain || status === 401 || status === 403 || status === 429) break;
        }
      }
      setNotice(`${done} ${mode === "draft" ? "drafts saved" : "listings published or pending approval"}. ${held} skipped or need attention.${done + held < batch.length ? " The remaining selected rows were not processed." : ""}`);
    } catch (error) {
      setNotice("No listings changed. " + message(error));
    } finally {
      setProgress("");
      running.current = false;
    }
  }

  const drafts = rows.filter(row => row.selected && canEdit(row) && !metadataProblem(row.fields)).length;
  const toPublish = rows.filter(row => row.selected && row.state === "draft" && row.listing).length;
  if (!canUpload) return <p>{!storageEnabled ? "Cloud uploads are unavailable." : "Verify your college before importing PDFs."}</p>;

  return <div className="stack">
    <p>Import free PDF listings for <strong>{college.state?.college}</strong>. Choose files or an extracted folder, review the details, then save drafts. No drafts go live until you select and publish them.</p>
    <div className="row">
      <label>Choose PDFs<input type="file" accept="application/pdf,.pdf" multiple disabled={active}
        onChange={e => { add(e.currentTarget.files); e.currentTarget.value = ""; }} /></label>
      <label>Choose a folder<input type="file" multiple {...{ webkitdirectory: "" }} disabled={active}
        onChange={e => { add(e.currentTarget.files); e.currentTarget.value = ""; }} /></label>
    </div>
    {!!rows.length && <>
      <div className="row">
        <label>Default branch<input value={branch} onChange={e => setBranch(e.target.value)} maxLength={80} disabled={active} /></label>
        <button type="button" className="secondary" disabled={active || !branch.trim()}
          onClick={() => setRows(old => old.map(row => canEdit(row) && !row.fields.branch.trim()
            ? { ...row, fields: { ...row.fields, branch: branch.trim() } } : row))}>Fill blank branches</button>
        <button type="button" className="secondary" disabled={active}
          onClick={() => setRows(old => old.map(row => canEdit(row) && !row.fields.description.trim()
            ? { ...row, fields: { ...row.fields, description: referenceDescription(row.fields) } } : row))}>Suggest blank descriptions</button>
      </div>
      <p>{rows.length} PDFs · {rows.filter(row => row.state === "draft").length} saved drafts · {rows.filter(row => row.state === "published").length} published</p>
      <div className="row">
        <button type="button" className="secondary" disabled={active}
          onClick={() => setRows(old => old.map(row => canEdit(row) && !row.needsReview && row.state !== "duplicate" && !metadataProblem(row.fields) ? { ...row, selected: true } : row))}>Select ready PDFs</button>
        <button type="button" className="secondary" disabled={active}
          onClick={() => setRows(old => old.map(row => ({ ...row, selected: row.state === "draft" })))}>Select saved drafts</button>
        <button type="button" className="secondary" disabled={active}
          onClick={() => setRows(old => old.map(row => ({ ...row, selected: false })))}>Clear selection</button>
      </div>
      <div className="stack">
      {rows.slice(page * PAGE, (page + 1) * PAGE).map(row => {
        const label = row.fields.title || row.file.name;
        const edit = (field: keyof BulkMetadata, value: string) => patch(row.id, { fields: { ...row.fields, [field]: value } });
        return <details className="panel" key={row.id}>
          <summary>{label} · {row.note || (row.needsReview ? "Review required" : metadataProblem(row.fields) || "Ready")}</summary>
          <div className="stack">
            <small>{sourcePath(row.file)}</small>
            <label><input type="checkbox" checked={row.selected} disabled={active || (!canEdit(row) && row.state !== "draft")}
              onChange={e => patch(row.id, { selected: e.currentTarget.checked })} /> Select {label}</label>
            {row.needsReview && <p>Check that this is course material, not a personal or non-course document.</p>}
            {canEdit(row) && <fieldset className="stack" disabled={active}>
              <legend>Listing details</legend>
              <label>Title<input maxLength={120} value={row.fields.title} onChange={e => edit("title", e.target.value)} /></label>
              <label>Subject<input maxLength={80} value={row.fields.subject} onChange={e => edit("subject", e.target.value)} /></label>
              <label>Semester<input type="number" min={1} max={99} value={row.fields.semester} onChange={e => edit("semester", e.target.value)} /></label>
              <label>Branch<input maxLength={80} value={row.fields.branch} onChange={e => edit("branch", e.target.value)} /></label>
              <label>Material type<select value={row.fields.materialType} onChange={e => edit("materialType", e.target.value as BulkMaterialType)}>
                {bulkMaterialTypes.map(type => <option key={type} value={type}>{materialTypes[type]}</option>)}</select></label>
              <label>Description<textarea maxLength={2000} value={row.fields.description} onChange={e => edit("description", e.target.value)} /></label>
            </fieldset>}
            {row.listing && <p>{row.fields.subject} · {row.fields.branch} · Semester {row.fields.semester} · {materialTypes[row.fields.materialType]} · Free<br />{row.fields.description}</p>}
            {row.state === "draft" && row.listing && <Link target="_blank" rel="noopener" href={"/upload?draft=" + encodeURIComponent(row.listing.id)}>Review saved draft</Link>}
          </div>
        </details>;
      })}
      </div>
      {rows.length > PAGE && <nav className="row" aria-label="PDF preview pages">
        <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page + 1} of {Math.ceil(rows.length / PAGE)}</span>
        <button type="button" disabled={(page + 1) * PAGE >= rows.length} onClick={() => setPage(page + 1)}>Next</button>
      </nav>}
      <label><input type="checkbox" checked={rights} disabled={active} onChange={e => setRights(e.target.checked)} /> I reviewed the selected files and have permission to share them.</label>
      <button type="button" disabled={active || !rights || !drafts} onClick={() => void run("draft")}>Upload {drafts} selected as drafts</button>
      {!!toPublish && <label><input type="checkbox" checked={publishConfirmed} disabled={active}
        onChange={e => setPublishConfirmed(e.target.checked)} /> Publish the selected drafts as free listings in Your College.</label>}
      {!!toPublish && <button type="button" disabled={active || !rights || !publishConfirmed} onClick={() => void run("publish")}>Publish {toPublish} selected drafts</button>}
    </>}
    {active && <><p role="status">{progress}</p><button type="button" className="secondary" onClick={() => { stop.current = true; }}>Stop after this file</button></>}
    {notice && <Feedback>{notice} <Link href="/my-stuff?tab=drafts">My Stuff drafts</Link></Feedback>}
  </div>;
}
