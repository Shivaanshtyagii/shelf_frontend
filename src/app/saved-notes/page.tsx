import { redirect } from "next/navigation";

export default function SavedNotesPage() {
  redirect("/my-stuff?tab=saved");
}
