import type { Listing } from "@/features/listings/model";

export type Decision = { id: number; outcome: string; reason: string; createdAt: string };
export type Report = { id: string; listingId: string; reason: string; status: string; response: string | null };
export type Appeal = { id: string; decisionId: number; reason: string; status: string; response: string | null };
export type ContentCheck = { listing_id: string; moderation_status: string; moderation_provider: string; sampled_pages: string; flagged_page_numbers: string; flag_reasons: string; text_snippet?: string };
export type ModerationQueue = { listings: Listing[]; reports: Report[]; appeals: Appeal[]; contentChecks?: ContentCheck[] };
