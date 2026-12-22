import { notFound } from "next/navigation";
import { MemberProfile } from "@/features/messaging/MemberProfile";

export const metadata = { title: "Member profile" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)) notFound();
  return <MemberProfile key={id} id={id.toLowerCase()} />;
}
