"use client";

import { useEffect, useRef, useState } from "react";
import { api, message } from "@/lib/api";
import type { Listing } from "@/features/listings/model";
import { Feedback } from "@/ui/Feedback";

export function DeleteListingDialog({ listing, onCancel, onDeleted }: {
  listing: Listing;
  onCancel: () => void;
  onDeleted: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  async function confirm() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      await api("/listings/" + listing.id, { method: "DELETE" });
    } catch (cause) {
      setError(message(cause));
      setPending(false);
      return;
    }
    onDeleted();
  }

  return <dialog ref={dialog} className="delete-dialog panel" aria-labelledby="delete-heading"
    aria-describedby="delete-question" onCancel={event => { event.preventDefault(); if (!pending) onCancel(); }}>
    <div className="stack">
      <h2 id="delete-heading">Delete listing?</h2>
      <p id="delete-question">Are you sure you want to permanently delete “{listing.title}”?</p>
      {error && <Feedback error>{error}</Feedback>}
      <div className="row">
        <button type="button" className="secondary" autoFocus disabled={pending} onClick={onCancel}>No</button>
        <button type="button" className="danger" disabled={pending} onClick={confirm}>{pending ? "Deleting…" : "Yes"}</button>
      </div>
    </div>
  </dialog>;
}
