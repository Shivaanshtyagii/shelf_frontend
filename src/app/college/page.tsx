import { Discovery } from "@/features/discovery/Discovery";

export const metadata = { title: "Your College" };

export default function CollegePage() {
  return <Discovery scope="CAMPUS_MATERIALS" />;
}
