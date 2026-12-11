import type { ReactNode } from "react";
import { BRAND_LOGO, BRAND_NAME } from "@/lib/brand";

/**
 * Shows the deployment's logo (NEXT_PUBLIC_BRAND_LOGO) when one is set,
 * otherwise renders `fallback` inside the given wrapper class.
 */
export function BrandMark({
  size,
  className,
  fallback,
}: {
  size: number;
  className: string;
  fallback: ReactNode;
}) {
  if (BRAND_LOGO) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={BRAND_LOGO}
        alt={BRAND_NAME}
        width={size}
        height={size}
        className="shrink-0 object-contain"
        style={{ width: size, height: size }}
      />
    );
  }
  return <div className={className}>{fallback}</div>;
}
