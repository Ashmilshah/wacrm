// Per-deployment branding. One codebase serves several brands: each
// deployment sets NEXT_PUBLIC_BRAND_NAME (and optionally
// NEXT_PUBLIC_BRAND_COLOR) at build time. Unset = stock wacrm.

export const BRAND_NAME: string =
  process.env.NEXT_PUBLIC_BRAND_NAME?.trim() || "wacrm";

export const BRAND_COLOR: string =
  process.env.NEXT_PUBLIC_BRAND_COLOR?.trim() || "#7c3aed";

/** Optional logo path under /public, e.g. "/brand/heyleban.png". */
export const BRAND_LOGO: string | null =
  process.env.NEXT_PUBLIC_BRAND_LOGO?.trim() || null;

const HAS_BRAND_COLOR = !!process.env.NEXT_PUBLIC_BRAND_COLOR?.trim();

/**
 * CSS that pins the accent tokens to the brand colour, whatever theme the
 * user picked. Empty when NEXT_PUBLIC_BRAND_COLOR is unset.
 */
export function brandColorCss(): string {
  if (!HAS_BRAND_COLOR || !/^#[0-9a-fA-F]{3,8}$/.test(BRAND_COLOR)) return "";
  const c = BRAND_COLOR;
  return `:root:root, html[data-theme]:root {
  --primary: ${c};
  --primary-foreground: #ffffff;
  --primary-hover: color-mix(in oklab, ${c} 85%, white);
  --primary-soft: color-mix(in oklab, ${c} 12%, transparent);
  --primary-soft-2: color-mix(in oklab, ${c} 20%, transparent);
  --ring: ${c};
  --chart-1: ${c};
  --sidebar-primary: ${c};
  --sidebar-primary-foreground: #ffffff;
  --sidebar-ring: ${c};
}`;
}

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
