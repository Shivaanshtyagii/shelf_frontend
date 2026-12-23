"use client";

import { useEffect, useState } from "react";
import { api, apiUrl } from "@/lib/api";
import { LoadingImage } from "@/ui/LoadingImage";
import { SkeletonBlock } from "@/ui/Skeleton";
import { Feedback } from "@/ui/Feedback";
import { PdfReader } from "./PdfReader";
import type { Card } from "./model";

export function PdfPreview({ src, preview, download = src, name = "notes.pdf" }: { src: string; preview?: string; download?: string; name?: string }) {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState<string>();
  return <div className="stack">
    {preview && <button type="button" className="pdf-preview" onClick={() => setOpen(true)} aria-label={"View PDF · " + name}>
      {loaded !== preview && <SkeletonBlock shape="frame" />}
      <iframe className="media-fade" data-ready={loaded === preview} onLoad={() => setLoaded(preview)} title="PDF preview" src={preview + "#page=1&toolbar=0"} tabIndex={-1} loading="lazy" />
    </button>}
    <div className="row"><button type="button" onClick={() => setOpen(true)}>View PDF</button>
      <a className="button secondary" href={download} download={name}>Download PDF</a></div>
    {open && <PdfReader src={src} name={name} close={() => setOpen(false)} />}
  </div>;
}

export function PhotoGallery({ urls, title, downloads }: { urls: string[]; title: string; downloads?: string[] }) {
  const [page, setPage] = useState(0);
  const [failedUrl, setFailedUrl] = useState<string>();
  const index = Math.min(page, urls.length - 1);
  if (index < 0) return null;
  return <div className="stack gallery">
    {failedUrl === urls[index] ? <Feedback error>Photo unavailable. <button onClick={() => setFailedUrl(undefined)}>Retry</button></Feedback> : <a className="media-frame" href={urls[index]} target="_blank" rel="noreferrer"><LoadingImage onError={() => setFailedUrl(urls[index])} src={urls[index]} alt={title + ", photo " + (index + 1)} /></a>}
    {downloads?.[index] && <a className="button secondary" href={downloads[index]} download>Download photo</a>}
    {urls.length > 1 && <div className="row">
      <button type="button" className="secondary" disabled={!index} onClick={() => setPage(index - 1)}>Previous</button>
      <span aria-live="polite">{index + 1} of {urls.length}</span>
      <button type="button" className="secondary" disabled={index === urls.length - 1} onClick={() => setPage(index + 1)}>Next</button>
    </div>}
  </div>;
}

export function SelectedMedia({ files, photos }: { files: File[]; photos: boolean }) {
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    const next = files.map(file => URL.createObjectURL(file));
    setUrls(next);
    return () => next.forEach(url => URL.revokeObjectURL(url));
  }, [files]);
  if (!urls.length) return null;
  return photos ? <PhotoGallery urls={urls} title="Product" /> : <PdfPreview src={urls[0]} preview={urls[0]} name={files[0]?.name} />;
}

function SavedPdf({ documentId, listing, attachment }: { listing: Card; documentId?: string | null; attachment: string }) {
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [preview, setPreview] = useState<string | null>();
  useEffect(() => {
    if (!documentId) return;
    const abort = new AbortController();
    api<{ previewUrl?: string }>("/documents/" + documentId, { signal: abort.signal })
      .then(doc => { if (!abort.signal.aborted) setPreview(doc.previewUrl ?? null); })
      .catch(() => { if (!abort.signal.aborted) setFailed(true); });
    return () => abort.abort();
  }, [documentId, retry]);
  if (failed) return <Feedback error>Preview unavailable. <button onClick={() => { setFailed(false); setRetry(retry + 1); }}>Retry</button> <a href={attachment}>Download PDF</a></Feedback>;
  if (documentId && preview === undefined) return <div className="pdf-preview preview-loading" aria-label="Loading PDF preview" aria-busy="true"><SkeletonBlock shape="frame" /></div>;
  const full = "/media/listings/" + listing.id;
  return <PdfPreview src={full} preview={preview ?? undefined} download={attachment} name={listing.title + ".pdf"} />;
}

export function ListingMedia({ listing, published = false }: { listing: Card & { assetId?: string | null }; published?: boolean }) {
  const base = apiUrl(published ? "/published/" + listing.id + "/file" : "/listings/" + listing.id + "/attachment");
  if (listing.scope !== "CAMPUS_MARKETPLACE") return <SavedPdf key={listing.assetId} documentId={listing.assetId} listing={listing} attachment={base} />;
  const urls = Array.from({ length: 1 + (listing.extraPhotoCount ?? 0) }, (_, index) => base + "?photo=" + index);
  return <PhotoGallery title={listing.title} urls={urls} downloads={published ? urls.map(url => url + "&download=true") : undefined} />;
}


export function ExpandableMedia({ listing, published = false }: { listing: Card & { assetId?: string | null }; published?: boolean }) {
  const [open, setOpen] = useState(false);
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{listing.scope === "CAMPUS_MARKETPLACE" ? "View product photos" : "View PDF"}</summary>
    {open && <ListingMedia listing={listing} published={published} />}
  </details>;
}
