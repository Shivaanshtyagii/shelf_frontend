import { useEffect, useRef, useState } from "react";
import { UploadProgress } from "@/ui/UploadProgress";
import { ReaderIcon } from "./ReaderIcon";

export function PrintPdf({ src }: { src: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  function print() {
    try {
      frame.current?.contentWindow?.focus();
      frame.current?.contentWindow?.print();
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }
  async function prepare() {
    if (url) {
      print();
      return;
    }
    setBusy(true);
    setFailed(false);
    request.current = new AbortController();
    try {
      const response = await fetch(src, { signal: request.current.signal });
      if (!response.ok) throw new Error();
      setUrl(URL.createObjectURL(await response.blob()));
    } catch {
      if (!request.current.signal.aborted) {
        setFailed(true);
        setBusy(false);
      }
    }
  }
  return (
    <>
      <button
        type="button"
        title="Print PDF"
        aria-label="Print PDF"
        disabled={busy}
        onClick={prepare}
      >
        <ReaderIcon name="print" />
      </button>
      {busy && <UploadProgress label="Preparing printable PDF…" />}
      {url && (
        <iframe
          ref={frame}
          className="print-frame"
          src={url}
          onLoad={print}
          title="Printable PDF"
          tabIndex={-1}
        />
      )}
      {failed && (
        <a href={src} target="_blank" rel="noreferrer">
          Open printable PDF
        </a>
      )}
    </>
  );
}
