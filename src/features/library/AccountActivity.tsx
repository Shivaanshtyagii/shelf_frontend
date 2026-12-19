"use client";

import { useEffect, useState } from "react";
import { api, message } from "@/lib/api";
import { statusLabel } from "@/lib/format";
import type { Appeal, Report } from "@/features/moderation/model";
import { Feedback } from "@/ui/Feedback";
import { PickupPanel } from "@/features/pickup/PickupPanel";
import { usePickups } from "@/features/pickup/usePickups";

type Activity = { reports: Report[]; appeals: Appeal[] };
export function AccountActivity({ memberId }: { memberId: string }) {
  const [activity, setActivity] = useState<Activity>();
  const [error, setError] = useState("");
  const { records, busy, error: pickupError, change } = usePickups();

  useEffect(() => {
    const abort = new AbortController();
    api<Activity>("/moderation/mine", { signal: abort.signal })
      .then(result => { if (!abort.signal.aborted) setActivity(result); })
      .catch(cause => { if (!abort.signal.aborted) setError(message(cause)); });
    return () => abort.abort();
  }, []);

  return <>
    {pickupError && <Feedback error>{pickupError}</Feedback>}
    {records && <PickupPanel records={records} memberId={memberId} busy={busy} change={change} />}
    {error && <Feedback error>{error}</Feedback>}
    {activity && <section className="panel stack">
      <h2>Reports and appeals</h2>
      {!activity.reports.length && !activity.appeals.length && <p className="muted">You have no reports or appeals.</p>}
      {activity.reports.map((report) => <div className="activity-row" key={report.id}><strong>Report · {statusLabel(report.status)}</strong>
        <p>{report.reason}</p>{report.response && <p className="muted">{report.response}</p>}</div>)}
      {activity.appeals.map((appeal) => <div className="activity-row" key={appeal.id}><strong>Appeal · {statusLabel(appeal.status)}</strong>
        <p>{appeal.reason}</p>{appeal.response && <p className="muted">{appeal.response}</p>}</div>)}
    </section>}
  </>;
}
