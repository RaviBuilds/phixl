// lib/site.ts
// ----------------------------------------------------------------------------
// One place for the facts the marketing pages state. If a price or limit
// changes, change it here (and in the credit_packages table) and every page,
// the structured data and the checkout copy follow.
//
// The packs here MUST match the rows in supabase/migrations/20261230_secure_credit_core.sql.
// Checkout never trusts this file: prices are read from the database.
// ----------------------------------------------------------------------------

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.phixl.online";

/** Free AI restorations a new account starts with (watermarked output). */
export const FREE_SIGNUP_CREDITS = 3;

export interface Pack {
  id: "pack_15" | "pack_50";
  name: string;
  credits: number;
  priceUsd: number;
}

export const PACKS: Pack[] = [
  { id: "pack_15", name: "15 restorations", credits: 15, priceUsd: 2.99 },
  { id: "pack_50", name: "50 restorations", credits: 50, priceUsd: 7.99 },
];

export const usd = (n: number): string => `$${n.toFixed(2)}`;
export const perPhoto = (p: Pack): string => `$${(p.priceUsd / p.credits).toFixed(2)}`;
