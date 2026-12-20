"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError, api, message } from "@/lib/api";
import { PeerAvatar } from "./PeerAvatar";

type Person = { displayName: string; username: string; photoAssetId: string | null };
type Result = { person: Person } | { error: string; signedOut: boolean };

export function MemberProfile({ id }: { id: string }) {
  const [result, setResult] = useState<Result>();

  useEffect(() => {
    const controller = new AbortController();
    api<Person>("/messages/people/" + id, { signal: controller.signal })
      .then(person => { if (!controller.signal.aborted) setResult({ person }); })
      .catch(cause => {
        if (!controller.signal.aborted) {
          setResult({ error: message(cause), signedOut: cause instanceof ApiError && cause.status === 401 });
        }
      });
    return () => controller.abort();
  }, [id]);

  if (!result) return <p role="status">Loading member profile…</p>;
  if ("error" in result) return <section className="stack">
    <p role="alert">{result.error}</p>
    {result.signedOut && <Link href="/account">Sign in</Link>}
  </section>;

  const { person } = result;
  return <section className="panel stack narrow" aria-labelledby="member-name">
    <div className="row">
      <PeerAvatar name={person.displayName} peer={id} photo={person.photoAssetId} enlarge />
      <div><h1 id="member-name">{person.displayName}</h1><p className="muted">@{person.username}</p></div>
    </div>
    <div className="row">
      <Link className="button" href={"/messages?to=" + id}>Open conversation</Link>
    </div>
  </section>;
}
