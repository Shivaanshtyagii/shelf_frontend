import { notFound } from "next/navigation";
import { MemberProfile } from "@/features/messaging/MemberProfile";

export const metadata = { title: "Member profile" };

export default async function Page({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  if (!/^[a-z0-9_]{1,64}$/i.test(username)) notFound();
  return <MemberProfile key={username} id={username.toLowerCase()} />;
}
