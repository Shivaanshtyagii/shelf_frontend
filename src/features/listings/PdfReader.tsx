"use client";

import { useEffect, useRef, useState } from "react";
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

export function PdfPages({ src, initialPage = 1, onOpen }: {
  src: string; initialPage?: number; onOpen?: (page: number) => void;
}) {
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
      if (active) setPdf(doc);
    }).catch(cause => {
      if (active) setError(cause?.status === 401 || cause?.status === 403
        ? "Sign in with a verified account to open the full PDF."
        : "This PDF is currently unavailable.");
    });
    return () => { active = false; void task?.destroy(); };
  }, [src]);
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
    }).catch(() => { if (active) setError("Could not display this page."); });
    return () => { active = false; render?.cancel(); };
  }, [pdf, number, onOpen]);
  const pageCanvas = <canvas ref={canvas} aria-label={"PDF page " + number} />;
  const controls = (error ? <p role="alert">{error}</p> : !pdf ? <p role="status">Loading PDF…</p> : <div className="row">
      <button type="button" className="secondary" disabled={number === 1} onClick={() => setNumber(number - 1)}>Previous</button>
      <span aria-live="polite">Page {number} of {pdf.numPages}</span>
      <button type="button" className="secondary" disabled={number === pdf.numPages} onClick={() => setNumber(number + 1)}>Next</button>
    </div>);
  if (onOpen) return <>
    <button className="note-page" type="button" aria-label="Open PDF viewer" onClick={() => onOpen(number)}>
      {pageCanvas}
    </button>
    <div className="note-pager">{controls}</div>
  </>;
  return <>{controls}<div className="reader-page">{pageCanvas}</div></>;
}
