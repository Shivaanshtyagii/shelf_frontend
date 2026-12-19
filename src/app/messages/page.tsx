import { Inbox } from "@/features/messaging/Inbox";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ to?: string }>;
}) {
  const { to } = await searchParams;
  return <Inbox key={to || "inbox"} to={to} />;
}
