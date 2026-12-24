import type { itemConditions, saleTypes } from "./marketplace";

export type Scope = "EXPLORE" | "CAMPUS_MATERIALS" | "CAMPUS_MARKETPLACE";
export type ListingStatus = "DRAFT" | "PENDING" | "APPROVED" | "REJECTED" | "ARCHIVED";
export const materialTypes = {
  NOTES: "Study notes", PYQ: "Previous year questions (PYQs)", LAB_MANUAL: "Lab manuals",
  CHEATSHEET: "Cheatsheets", HANDWRITTEN: "Handwritten notes", MID_SEM: "Mid-sem papers", END_SEM: "End-sem papers", OTHER: "Other",
} as const;

export type Card = {
  metrics?: { likes: number; liked: boolean; downloads: number; rating: number | null; reviews: number; pages: number | null } | null;
  examName?: string | null;
  topics?: string[] | null;
  ownerId?: string;
  customMaterialType?: string | null;
  branch?: string | null;
  semester?: number | null; itemCondition?: keyof typeof itemConditions | null;
  saleType?: keyof typeof saleTypes | null;
  marketplaceItemCode?: string | null;
  brandModel?: string | null;
  materialType?: keyof typeof materialTypes | null;
  id: string; scope: Scope; title: string; description: string; subject: string; priceMinor: number;
  pickupPlaceId?: string | null; pickupLocation?: string | null; extraPhotoCount?: number;
  publishedAt: string | null;
};
export type Listing = Card & {
  ownerId: string; institutionId: string | null; assetId: string | null; status: ListingStatus; scanInProgress?: boolean; revision: number;
};
export type ListingPage = {
  items: Card[]; page: number; hasNext: boolean; totalPages: number;
  filters?: { branches: string[]; semesters: number[]; colleges: MaterialCollege[]; selectedCollegeId: string | null } | null;
  exploreFilters?: { exams: string[]; subjects: string[]; topics: string[] } | null;
};

export const scopeLabels: Record<Scope, string> = {
  EXPLORE: "Explore", CAMPUS_MATERIALS: "Campus Materials", CAMPUS_MARKETPLACE: "Campus Marketplace",
};

export type MaterialCollege = { id: string; name: string; aliases?: string | null };
