"use client";

import { PendingResults, RowSkeletons } from "@/ui/Skeleton";
import { Feedback } from "@/ui/Feedback";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, message } from "@/lib/api";

export default function SavedNotes() {
  const [notes, setNotes] = useState<{ id: string; title: string }[]>();
  const [retry, setRetry] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    api<typeof notes>("/saved-notes?offset=" + offset, {
      signal: controller.signal,
    })
      .then(rows => { if (!controller.signal.aborted) setNotes(rows); })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(message(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [offset, retry]);
  return (
    <section className="stack">
      {error ? (
        <Feedback error>{error} <button onClick={() => setRetry(retry + 1)}>Retry</button></Feedback>
      ) : !notes ? (
        <RowSkeletons label="Loading saved notes" />
      ) : notes.length ? (
        <PendingResults busy={loading}><div className="stack">{notes.map((note) => (
          <Link className="panel" key={note.id} href={"/notes/" + note.id}>
            {note.title}
          </Link>
        ))}</div></PendingResults>
      ) : (
        <p>{offset ? "No more saved notes." : "Notes you save appear here."}</p>
      )}
      <div className="row">
        {offset > 0 && (
          <button onClick={() => setOffset(offset - 50)}>Previous</button>
        )}
        {notes?.length === 50 && (
          <button disabled={loading} onClick={() => setOffset(offset + 50)}>
            Next
          </button>
        )}
      </div>
    </section>
  );
}
