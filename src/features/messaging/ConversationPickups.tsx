import { PickupPanel } from "@/features/pickup/PickupPanel";
import { usePickups } from "@/features/pickup/usePickups";

export function ConversationPickups({ peer, suggest }: { peer: string; suggest: (text: string) => void }) {
  const { records, busy, error, change } = usePickups(peer);
  if (!records?.length) return error ? <small role="alert">Pickups unavailable. {error}</small> : null;
  const first = records[0];
  const memberId = first.sellerId === peer ? first.buyerId : first.sellerId;
  return <div className="conversation-pickups">
    <PickupPanel memberId={memberId} records={records} busy={busy} change={change} />
    {error && <p role="alert">{error}</p>}
    <div className="row">
      <small>Quick pickup</small>
      {["Can we meet at the library?", "What time works for you?"].map(text =>
        <button key={text} className="secondary" onClick={() => suggest(text)}>{text}</button>)}
    </div>
  </div>;
}
