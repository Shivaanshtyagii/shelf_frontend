"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { currentMember } from "@/features/account/session";
import { api, message } from "@/lib/api";
import { statusLabel } from "@/lib/format";
import { LibraryListings } from "./LibraryListings";
import type { Appeal, Report } from "@/features/moderation/model";
import type { Member } from "@/features/account/model";
import type { Pickup } from "@/features/pickup/model";
import { Empty, Feedback } from "@/ui/Feedback";
import { PickupPanel } from "@/features/pickup/PickupPanel";

type Activity = { reports: Report[]; appeals: Appeal[] };
type Library = { pickup: Pickup[]; activity: Activity };

export function MyStuff() {
  const [user, setUser] = useState<Member>();
  const [library, setLibrary] = useState<Library>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean }>();

  const refresh = useCallback(async (signal?: AbortSignal) => {
    const options = { signal };
    const member = await currentMember(signal);
    if (signal?.aborted) return;
    setUser(member);
    if (!member) return;
    const [pickup, activity] = await Promise.all([
      api<Pickup[]>("/pickup", options),
      api<Activity>("/moderation/mine", options),
    ]);
    if (!signal?.aborted) setLibrary({ pickup, activity });
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    refresh(abort.signal).catch((error: unknown) => { if (!abort.signal.aborted) setNotice({ text: message(error), error: true }); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [refresh]);

  async function mutate(path: string, body: unknown, text: string) {
    setBusy(true);
    setNotice(undefined);
    try {
      await api(path, { method: "POST", body });
      await refresh();
      setNotice({ text, error: false });
    } catch (error) { setNotice({ text: message(error), error: true }); }
    finally { setBusy(false); }
  }

  if (loading) return <Feedback>Loading your account activity…</Feedback>;
  if (!user || !library) return notice ? <Feedback error>{notice.text}</Feedback>
    : <Empty title="Make this space yours"><Link href="/account">Sign in to view your activity</Link></Empty>;

  return <div className="stack generous">
    {notice && <Feedback error={notice.error}>{notice.text}</Feedback>}
    {!user.verified && <Empty title="Verify your account email"><Link href="/account">Manage verification</Link></Empty>}
    <section className="panel stack">
      <LibraryListings />
    </section>
    {library.pickup.length > 0 && <PickupPanel records={library.pickup} memberId={user.id} busy={busy}
      change={(pickup, status, meetingLocation, meetingTime) => void mutate("/pickup/" + pickup.id,
        { status, meetingLocation, meetingTime }, "Pickup updated.")} />}
    {(library.activity.reports.length > 0 || library.activity.appeals.length > 0) && <section className="panel stack">
      <h2>Reports and appeals</h2>
      {library.activity.reports.map((report) => <div className="activity-row" key={report.id}><strong>Report · {statusLabel(report.status)}</strong>
        <p>{report.reason}</p>{report.response && <p className="muted">{report.response}</p>}</div>)}
      {library.activity.appeals.map((appeal) => <div className="activity-row" key={appeal.id}><strong>Appeal · {statusLabel(appeal.status)}</strong>
        <p>{appeal.reason}</p>{appeal.response && <p className="muted">{appeal.response}</p>}</div>)}
    </section>}
  </div>;
}
