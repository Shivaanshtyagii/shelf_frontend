import { Discovery } from "@/features/discovery/Discovery";

export const metadata = { title: "Your College" };

export default function CollegePage() {
  return <><header className="page-heading"><h1>Your College</h1></header>
    <Discovery scope="CAMPUS_MATERIALS" /></>;
}
