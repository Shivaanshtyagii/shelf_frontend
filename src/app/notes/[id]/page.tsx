import { NoteDetail } from "@/features/discovery/NoteDetail";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <NoteDetail key={(await params).id} id={(await params).id} />;
}
