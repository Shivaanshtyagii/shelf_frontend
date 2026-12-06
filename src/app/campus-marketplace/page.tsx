import { Discovery } from "@/features/discovery/Discovery";

export const metadata = { title: "Campus Marketplace" };

export default function MarketplacePage() {
  return <><header className="page-heading"><h1>Campus Marketplace</h1></header>
    <Discovery scope="CAMPUS_MARKETPLACE" /></>;
}
