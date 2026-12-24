"use client";

import { buddyReact } from "@/ui/StudyBuddyMascot";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { api, apiUrl, message } from "@/lib/api";
import { scopeLabels } from "@/features/listings/model";
import { statusLabel } from "@/lib/format";
import type { DirectoryRequest } from "@/features/college/model";
import type { ModerationQueue } from "@/features/moderation/model";
import { ReviewQueueSkeleton } from "./ReviewQueueSkeleton";
import { Feedback } from "@/ui/Feedback";


type Submit = (fields: FormData) => void;

function ReviewForm({ children, busy, pending, submit, reason = true }: { children: ReactNode; busy: boolean; pending: boolean; submit: Submit; reason?: boolean }) {
  return <form className="stack narrow" onSubmit={(event) => { event.preventDefault(); submit(new FormData(event.currentTarget)); }}>
    {children}
    {reason && <label>Decision reason<textarea name="reason" required maxLength={800} rows={2} /></label>}
    <button type="submit" disabled={busy} aria-busy={pending}>{pending ? "Saving decision…" : "Save decision"}</button>
  </form>;
}

export function ReviewWorkspace() {
  const [photos, setPhotos] = useState<{asset_id: string; moderation_status: string; flag_reason?: string}[]>([]);
  const [queue, setQueue] = useState<ModerationQueue>();
  const [directory, setDirectory] = useState<DirectoryRequest[]>([]);
  const [pending, setPending] = useState("");
  const busy = Boolean(pending);
  const [retry, setRetry] = useState(0);
  const [notice, setNotice] = useState<{ text: string; error: boolean }>();

  const load = useCallback(async (signal?: AbortSignal) => {
    const [work, requests, pendingPhotos] = await Promise.all([
      api<ModerationQueue>("/moderation/queue", { signal }),
      api<DirectoryRequest[]>("/institutions/review", { signal }),
      api<{asset_id: string; moderation_status: string; flag_reason?: string}[]>("/moderation/photos", { signal }),
    ]);
    if (!signal?.aborted) { setQueue(work); setDirectory(requests); setPhotos(pendingPhotos); }
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    load(abort.signal).catch((error: unknown) => { if (!abort.signal.aborted) setNotice({ text: message(error), error: true }); });
    return () => abort.abort();
  }, [load, retry]);

  async function act(path: string, body: unknown) {
    setPending(path);
    setNotice(undefined);
    try {
      await api(path, { method: "POST", body });
      await load();
      buddyReact("encouraging");
      setNotice({ text: "Decision saved.", error: false });
    } catch (error) {
      buddyReact("alert");
      setNotice({ text: message(error), error: true });
    } finally { setPending(""); }
  }

  const decision = (path: string): Submit => (fields) => void act(path,
    { accepted: fields.get("decision") === "accept", reason: fields.get("reason") });

  if (!queue) return notice ? <Feedback error>{notice.text} <button onClick={() => { setNotice(undefined); setRetry(retry + 1); }}>Retry</button></Feedback> : <ReviewQueueSkeleton />;

  return <div className="stack generous">
    {notice && <Feedback error={notice.error}>{notice.text}</Feedback>}
    <section className="panel stack">
      <h2>Listings</h2>
      {!queue.listings.length && <p className="muted">No pending listings.</p>}
      {queue.listings.map((listing) => {
        const check = queue.contentChecks?.find(row => row.listing_id === listing.id);
        return <article className="activity-row stack" key={listing.id}>
        <div className="row split"><h3>{listing.title}</h3><span className="tag">{scopeLabels[listing.scope]}</span></div>
        <p>{listing.description}</p>
        {check && <div className="stack">
          <span className="tag">{statusLabel(check.moderation_status)}</span>
          <p>Reasons: {JSON.parse(check.flag_reasons).join(", ") || "Awaiting scan"}</p>
          <p>Sampled pages: {JSON.parse(check.sampled_pages).join(", ") || "None yet"}</p>
          <p>Flagged pages: {JSON.parse(check.flagged_page_numbers).join(", ") || "None"}</p>
          {check.text_snippet && <blockquote>{check.text_snippet}</blockquote>}
          {listing.assetId && listing.scope !== "CAMPUS_MARKETPLACE" && [...new Set<number>([...JSON.parse(check.flagged_page_numbers || "[]"), ...JSON.parse(check.sampled_pages || "[]")])].map((page: number) =>
            <a key={page} href={apiUrl("/listings/" + listing.id + "/attachment?inline=true") + "#page=" + page} target="_blank" rel="noreferrer">Review page {page}</a>)}
        </div>}
        {listing.assetId && <a href={apiUrl("/listings/" + listing.id + "/attachment")} target="_blank" rel="noreferrer">Open attachment for review</a>}
        <ReviewForm busy={busy} pending={pending === "/moderation/listings/" + listing.id} submit={(fields) => void act("/moderation/listings/" + listing.id,
          { revision: listing.revision, outcome: fields.get("decision"), reason: fields.get("reason") })}>
          <label>Decision<select name="decision" required defaultValue=""><option value="" disabled>Choose a decision</option><option value="APPROVED">Approve</option><option value="REJECTED">Reject</option></select></label>
        </ReviewForm>
      </article>})}
    </section>
    <section className="panel stack">
      <h2>Profile photos</h2>
      {!photos.length && <p className="muted">No pending photos.</p>}
      {photos.map(photo => <article key={photo.asset_id} className="activity-row stack">
        <span className="tag">{statusLabel(photo.moderation_status)}</span>
        <p>{photo.flag_reason || "Awaiting scan"}</p>
        <a href={apiUrl("/moderation/photos/" + photo.asset_id + "/preview")} target="_blank" rel="noreferrer">Open photo for review</a>
        <ReviewForm busy={busy} pending={pending === "/moderation/photos/" + photo.asset_id} submit={decision("/moderation/photos/" + photo.asset_id)}><DecisionInput /></ReviewForm>
      </article>)}
    </section>
    <section className="panel stack">
      <h2>Directory and affiliation requests</h2>
      {!directory.length && <p className="muted">No pending directory requests.</p>}
      {directory.map((request) => <article key={request.id} className="activity-row stack">
        <h3>{request.name ?? statusLabel(request.kind)}</h3>
        {request.institutionId && <p>College ID <code>{request.institutionId}</code></p>}
        {request.detail && <p>{request.detail}</p>}
        <ReviewForm busy={busy} pending={pending === "/institutions/review/" + request.id} reason={false} submit={(fields) => void act("/institutions/review/" + request.id,
          { approved: fields.get("decision") === "accept", verifiedValue: fields.get("verifiedValue") })}>
          <DecisionInput />
          {request.kind !== "AFFILIATION" && <label>{request.kind === "INSTITUTION" ? "Official email domain" : "Official course code"}
            <input name="verifiedValue" maxLength={request.kind === "COURSE" ? 30 : 253} /></label>}
        </ReviewForm>
      </article>)}
    </section>
    <section className="panel stack">
      <h2>Reports and appeals</h2>
      {!queue.reports.length && !queue.appeals.length && <p className="muted">No pending reports or appeals.</p>}
      {queue.reports.map((report) => <article key={report.id} className="activity-row stack">
        <h3>Report</h3><p>{report.reason}</p>
        <ReviewForm busy={busy} pending={pending === "/moderation/reports/" + report.id} submit={decision("/moderation/reports/" + report.id)}><DecisionInput accept="Resolve" reject="Dismiss" /></ReviewForm>
        <details><summary>Take down reported listing</summary>
          <ReviewForm busy={busy} pending={pending === "/moderation/listings/" + report.listingId + "/takedown"} submit={(fields) => void act("/moderation/listings/" + report.listingId + "/takedown",
            { reason: fields.get("reason") })}><p>Removes the listing from discovery and file delivery.</p></ReviewForm>
        </details>
      </article>)}
      {queue.appeals.map((appeal) => <article key={appeal.id} className="activity-row stack">
        <h3>Appeal for decision {appeal.decisionId}</h3><p>{appeal.reason}</p>
        <ReviewForm busy={busy} pending={pending === "/moderation/appeals/" + appeal.id} submit={decision("/moderation/appeals/" + appeal.id)}><DecisionInput accept="Uphold appeal" reject="Dismiss" /></ReviewForm>
      </article>)}
    </section>
  </div>;
}

function DecisionInput({ accept = "Approve", reject = "Reject" }: { accept?: string; reject?: string }) {
  return <label>Decision<select name="decision" required defaultValue=""><option value="" disabled>Choose a decision</option>
    <option value="accept">{accept}</option><option value="reject">{reject}</option></select></label>;
}
