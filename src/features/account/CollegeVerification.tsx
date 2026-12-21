"use client";

import { createPortal } from "react-dom";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, ApiError, message } from "@/lib/api";
import { UploadProgress } from "@/ui/UploadProgress";
import { Feedback } from "@/ui/Feedback";

const endpoint = "/account/college-verification";
const changed = "shelf:college-verification";
export type CollegeStatus = {
  code: string | null;
  college: string | null;
  status: string;
  method: string | null;
  reason: string | null;
  suggestedEmail: string | null;
  studentIdAvailable: boolean;
};

export function useCollegeVerification() {
  const [state, setState] = useState<CollegeStatus>();
  const [error, setError] = useState("");
  useEffect(() => {
    let abort = new AbortController();
    function refresh() {
      abort.abort();
      abort = new AbortController();
      const { signal } = abort;
      api<CollegeStatus>(endpoint, { signal }).then(value => {
        if (!signal.aborted) { setState(value); setError(""); }
      }).catch(err => { if (!signal.aborted) setError(err instanceof ApiError && err.status === 404 ? "The running backend needs the college verification update." : message(err)); });
    }
    refresh();
    window.addEventListener(changed, refresh);
    return () => { abort.abort(); window.removeEventListener(changed, refresh); };
  }, []);
  return { state, error };
}

export function refreshCollegeVerification() { window.dispatchEvent(new Event(changed)); }

export function CollegeVerificationControl({ state, reset = false, label = "Verify college" }: {
  state?: CollegeStatus; reset?: boolean; label?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selectedMethod, setMethod] = useState<"email" | "proof">("email");
  const [sent, setSent] = useState(false);
  const [percent, setPercent] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  if (!state) return null;
  if (!state.code) return <Link href="/account">Select your college in Edit profile</Link>;
  const verified = state.status === "VERIFIED";
  const proofAvailable = state.studentIdAvailable;
  const method = proofAvailable ? selectedMethod : "email";

  function openVerification(method: "email" | "proof") {
    setMethod(method);
    setNotice("");
    dialog.current?.showModal();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true); setNotice("");
    try {
      if (verified) await api(endpoint, { method: "DELETE" });
      else if (method === "proof") await api(endpoint + "/proof", { method: "POST", body: form,
        onUploadProgress: (loaded, total) => setPercent(Math.floor(100 * loaded / total)) });
      else if (sent) await api(endpoint + "/confirm", { method: "POST", body: { otp: form.get("otp") } });
      else {
        await api(endpoint + "/email", { method: "POST", body: { email: form.get("email") } });
        setSent(true); setNotice("Check your college inbox. The code expires in 10 minutes.");
        return;
      }
      refreshCollegeVerification();
      setSent(false);
      dialog.current?.close();
    } catch (err) { setNotice(message(err)); }
    finally { setBusy(false); setPercent(undefined); }
  }
  return <>
    {verified && <span className="tag">✓ Verified Student</span>}
    {(!verified || reset) && <button type="button" className="secondary" onClick={() => {
      openVerification(!verified && proofAvailable && !state.suggestedEmail ? "proof" : "email");
    }}>
        {verified ? "Reset verification" : label}</button>}
    {proofAvailable && reset && !verified && <button type="button" className="secondary" onClick={() => openVerification("proof")}>
      Upload college ID card</button>}
    {state.status === "REJECTED" && <Feedback error>{state.reason || "Proof rejected. Try again with current enrollment proof."}</Feedback>}
    {createPortal(<dialog ref={dialog} className="panel verification-dialog" aria-label="College verification">
      <div className="row split"><h2>{verified ? "Reset verification?" : "Verify your college"}</h2>
        <button className="secondary" type="button" onClick={() => dialog.current?.close()}>Close</button></div>
      <p>{state.college}</p>
      {!verified && proofAvailable && !state.suggestedEmail && <p>
        If your college uses Gmail or another personal email provider, verify with your student ID.
      </p>}
      <form className="stack" onSubmit={submit}>
        {verified ? <p>You’ll need to verify again before publishing campus listings.</p> : method === "email" ? sent ?
          <label key="otp">Six-digit code<input name="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required /></label> :
          <label key="email">College email<input name="email" type="email" defaultValue={state.suggestedEmail ?? ""} required /></label> :
          <label>College ID card<input name="file" type="file" accept="image/png,image/jpeg,application/pdf" required />
            <small>PDF, JPEG or PNG, up to 5 MiB. Gemini checks the ID against your saved full name and college. Shelf does not store the uploaded ID.</small></label>}
        <button disabled={busy}>{busy ? "Checking…" : verified ? "Confirm reset" : method === "proof" ? "Submit proof" : sent ? "Confirm code" : "Send code"}</button>
      </form>
      {busy && !verified && method === "proof" && <UploadProgress label={percent === 100 ? "Checking your ID…" : "Uploading college ID…"} percent={percent === 100 ? undefined : percent} />}
      {proofAvailable && !verified && <button type="button" className="text-button" disabled={busy} onClick={() => { setMethod(method === "email" ? "proof" : "email"); setNotice(""); }}>
        {method === "email" ? "Upload college ID card" : "Use college email"}</button>}
      {!verified && !proofAvailable && <p>Student ID verification is currently unavailable.</p>}
      {sent && method === "email" && <button className="text-button" disabled={busy} onClick={() => setSent(false)}>Request another code</button>}
      {notice && <Feedback>{notice}</Feedback>}
    </dialog>, document.body)}
  </>;
}
