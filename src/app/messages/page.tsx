import { Inbox } from "@/features/messaging/Inbox";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ to?: string }>;
}) {
  const { to } = await searchParams;
  const peer = typeof to === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(to) ? to.toLowerCase() : undefined;
  return <Inbox to={peer} />;
}
