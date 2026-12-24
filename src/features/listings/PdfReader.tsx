"use client";

import { useEffect, useRef, useState } from "react";
import { Feedback } from "@/ui/Feedback";
import { SkeletonBlock } from "@/ui/Skeleton";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";

export function PdfReader({ src, name, close, initialPage = 1 }: {
  src: string; name: string; close: () => void; initialPage?: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} onCancel={event => { event.preventDefault(); close(); }} aria-label="PDF viewer" className="pdf-reader">
    <div className="row split"><strong>{name}</strong><button type="button" onClick={close} autoFocus>Close</button></div>
    <PdfPages src={src} initialPage={initialPage} />
  </dialog>;
}

type PageProps = {
  src: string; totalPages?: number | null; initialPage?: number; onOpen?: (page: number) => void;
  toolbar?: React.ReactNode; footer?: React.ReactNode;
  onMetadata?: (metadata: { language?: string; pages: number }) => void;
};

export function PdfPages(props: PageProps) {
  const [retry, setRetry] = useState(0);
  return <RenderedPages key={props.src + ":" + retry} {...props} retry={() => setRetry(retry + 1)} />;
}

function RenderedPages({ src, totalPages, initialPage = 1, onOpen, onMetadata, toolbar, footer, retry }: PageProps & { retry: () => void }) {
  const [rendered, setRendered] = useState<number>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy>();
  const [number, setNumber] = useState(initialPage);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    let task: ReturnType<typeof import("pdfjs-dist").getDocument> | undefined;
    import("pdfjs-dist").then(async lib => {
      if (!active) return;
      lib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      task = lib.getDocument({ url: src, isEvalSupported: false });
      const doc = await task.promise;
      if (!active) return;
      setPdf(doc);
      if (onMetadata) {
        const metadata = await doc.getMetadata().catch(() => null);
        const language = metadata?.info && "Language" in metadata.info ? metadata.info.Language : undefined;
        if (active) onMetadata({ pages: doc.numPages, language: typeof language === "string" ? language : undefined });
      }
    }).catch(cause => {
      if (active) setError(cause?.status === 401 || cause?.status === 403
        ? "Sign in with a verified account to open the full PDF."
        : "This PDF is currently unavailable.");
    });
    return () => { active = false; void task?.destroy(); };
  }, [src, onMetadata]);
  useEffect(() => {
    if (!pdf) return;
    let active = true;
    let render: RenderTask | undefined;
    pdf.getPage(number).then(async page => {
      if (!active || !canvas.current) return;
      const node = canvas.current;
      const viewport = page.getViewport({ scale: 1 });
      const scale = Math.min(2, (onOpen ? 840 : 1600) / Math.max(viewport.width, viewport.height));
      const view = page.getViewport({ scale });
      node.width = Math.ceil(view.width);
      node.height = Math.ceil(view.height);
      render = page.render({ canvasContext: node.getContext("2d")!, viewport: view });
      await render.promise;
      if (active) setRendered(number);
    }).catch(() => { if (active) setError("Could not display this page."); });
    return () => { active = false; render?.cancel(); };
  }, [pdf, number, onOpen]);
  const ready = rendered === number;
  const pageCanvas = <>{!ready && !error && <SkeletonBlock shape="frame" />}<canvas className="media-fade" data-ready={ready && !error} ref={canvas} aria-label={"PDF page " + number} /></>;
  const controls = (error ? <Feedback error>{error} <button onClick={retry}>Retry</button></Feedback> : !pdf ? <p role="status">Loading PDF…</p> : <div className="row">
      <button type="button" className="secondary" disabled={number === 1} onClick={() => setNumber(number - 1)}>Previous</button>
      <span aria-live="polite">Page {number} of {pdf.numPages}</span>
      <button type="button" className="secondary" disabled={number === pdf.numPages} onClick={() => setNumber(number + 1)}>Next</button>
    </div>);
  if (onOpen) {
    const pages = totalPages ?? pdf?.numPages;
    return <>
      <button className="note-page" aria-busy={!ready && !error} type="button"
        aria-label={"Open PDF at page " + number} onClick={() => onOpen(number)}>
        <span className="note-paper" data-ready={ready && !error}>{pageCanvas}</span>
      </button>
      {pages && <span className="note-count">{pages} {pages === 1 ? "Page" : "Pages"}</span>}
      {error ? <div className="note-preview-error">{controls}</div> : pdf && pdf.numPages > 1 &&
        <div className="note-pager">
          <button type="button" aria-label="Previous page" disabled={number === 1} onClick={() => setNumber(number - 1)}>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>
          </button>
          <span aria-live="polite">Page {number} of {pdf.numPages}</span>
          <button type="button" aria-label="Next page" disabled={number === pdf.numPages} onClick={() => setNumber(number + 1)}>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
          </button>
        </div>}
    </>;
  }
  if (toolbar) return <><div className="document-stage">
    {pdf && <span className="document-page-count">Page {number} of {pdf.numPages}</span>}
    <div className="document-tools">{toolbar}</div>
    <div className="reader-page" aria-busy={!ready && !error}>{pageCanvas}</div></div>
    <div className="document-footer">{footer}{controls}</div></>;
  return <>{controls}<div className="reader-page" aria-busy={!ready && !error}>{pageCanvas}</div></>;
}
