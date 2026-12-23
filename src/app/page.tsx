import { Discovery } from "@/features/discovery/Discovery";
import "./explore.css";
import { Suspense } from "react";

async function ExploreResults({searchParams}: {searchParams: Promise<{q?:string}>}) {
  const query = (await searchParams).q;
  return <Discovery scope="EXPLORE" initialSearch={typeof query === "string" ? query : ""} />;
}

export default function ExplorePage(props: Parameters<typeof ExploreResults>[0]) {
  return <Suspense fallback={<div inert><Discovery scope="EXPLORE" shell /></div>}><ExploreResults {...props} /></Suspense>;
}
