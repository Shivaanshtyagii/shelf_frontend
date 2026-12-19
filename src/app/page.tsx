import { Discovery } from "@/features/discovery/Discovery";
import "./explore.css";

export default async function ExplorePage({searchParams}: {searchParams: Promise<{q?:string}>}) {
  const query = (await searchParams).q;
  return <Discovery scope="EXPLORE" initialSearch={typeof query === "string" ? query : ""} />;
}
