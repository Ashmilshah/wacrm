// Per-deployment branding. One codebase serves several brands: each
// deployment sets NEXT_PUBLIC_BRAND_NAME (and optionally
// NEXT_PUBLIC_BRAND_COLOR) at build time. Unset = stock wacrm.

export const BRAND_NAME: string =
  process.env.NEXT_PUBLIC_BRAND_NAME?.trim() || "wacrm";

export const BRAND_COLOR: string =
  process.env.NEXT_PUBLIC_BRAND_COLOR?.trim() || "#7c3aed";

export const IS_CUSTOM_BRAND = BRAND_NAME !== "wacrm";

const STOCK_PRODUCT_NAMES = ["CRM Template for WhatsApp", "wacrm"];

/** Swap stock product names for the brand name in a message catalogue. */
export function brandMessages<T>(messages: T): T {
  if (!IS_CUSTOM_BRAND) return messages;
  const walk = (v: unknown): unknown => {
    if (typeof v === "string") {
      let s = v;
      for (const n of STOCK_PRODUCT_NAMES) s = s.split(n).join(BRAND_NAME);
      return s;
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") {
      return Object.fromEntries(
        Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, walk(x)]),
      );
    }
    return v;
  };
  return walk(messages) as T;
}
