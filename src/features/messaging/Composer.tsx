import { useRef, useState, type FormEvent } from "react";
import { api, message } from "@/lib/api";
import { uploadAsset } from "@/lib/upload-asset";
import { UploadProgress } from "@/ui/UploadProgress";
import { ConversationPickups } from "./ConversationPickups";

const emojis = Array.from("😀😂😊😍🥳😅😭🤔😎👍👋🙏👏💚🔥🎉📚✅");

export function Composer({ peer, compact, sent }: {
  peer: string; compact?: boolean; sent: () => void;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File>();
  const [uploaded, setUploaded] = useState<string>();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number>();
  const [error, setError] = useState("");

  function insert(text: string) {
    const field = input.current;
    if (!field || busy) return;
    if (field.value.length - (field.selectionEnd - field.selectionStart) + text.length <= field.maxLength)
      field.setRangeText(text, field.selectionStart, field.selectionEnd, "end");
    field.focus();
    setOpen(false);
  }

  function select(next?: File) {
    setError("");
    setUploaded(undefined);
    setFile(undefined);
    if (!next) return;
    const pdf = next.type === "application/pdf";
    if ((!pdf && !["image/png", "image/jpeg"].includes(next.type)) || !next.size ||
        next.size > (pdf ? 25000000 : 8000000) || next.name.length > 180) {
      setError("Choose a PDF up to 25 MB or a JPEG or PNG up to 8 MB with a name under 181 characters.");
      return;
    }
    setFile(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = input.current?.value.trim() ?? "";
    if (busy || (!body && !file)) return;
    setBusy(true);
    setOpen(false);
    setError("");
    try {
      let attachment = uploaded;
      if (file && !attachment) {
        attachment = await uploadAsset(file, file.type === "application/pdf" ? "PDF" : "PHOTO",
          (loaded, total) => setProgress(Math.floor(100 * loaded / total)));
        setUploaded(attachment);
      }
      await api("/messages/" + peer, { method: "POST", body: { body, attachment, filename: file?.name } });
      if (input.current) input.current.value = "";
      select();
      sent();
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
      setProgress(undefined);
    }
  }

  return <>
    {!compact && <ConversationPickups peer={peer} suggest={insert} />}
    {error && <p role="alert">{error}</p>}
    {file && <div className="chat-file">{file.name}
      <button className="text-button" disabled={busy} onClick={() => select()}>Remove</button>
    </div>}
    {progress !== undefined && <UploadProgress label="Uploading attachment…" percent={progress} />}
    {open && <div className="chat-emojis" role="group" aria-label="Emojis">
      {emojis.map(emoji => <button key={emoji} onClick={() => insert(emoji)}>{emoji}</button>)}
    </div>}
    <form className="message-composer" onSubmit={submit}>
      <input hidden ref={picker} type="file" accept="image/jpeg,image/png,application/pdf"
        onChange={event => {
          if (event.target.files?.length) select(event.target.files[0]);
          event.target.value = "";
        }} />
      <button type="button" className="chat-tool" disabled={busy} aria-label="Attach photo or PDF"
        title="Attach photo or PDF" onClick={() => picker.current?.click()}>
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M20 11 11 20a6 6 0 0 1-8-8l10-10a4 4 0 0 1 6 6L9 18a2 2 0 0 1-3-3l9-9"/>
        </svg>
      </button>
      <button type="button" className="chat-tool" disabled={busy} aria-label="Choose emoji"
        aria-expanded={open} onClick={() => setOpen(!open)}>☺</button>
      <textarea ref={input} aria-label="Message" rows={1} placeholder="Write a message…" name="body"
        disabled={busy} required={!file} maxLength={2000} />
      <button disabled={busy}>{busy ? "Sending…" : "Send"}</button>
    </form>
  </>;
}
