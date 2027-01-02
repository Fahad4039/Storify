import Link from "@/components/language/link";
import { ShieldCheck, Store } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { ElectronicsSectionHeading } from "@/components/store/sections/themes/electronics-section-heading";
import { CheckoutLiquidEtherBackground } from "@/components/checkout/checkout-liquid-ether-background";
import { CheckoutFooterTrustBar } from "@/components/checkout/checkout-footer-trust-bar";
import {
  CheckoutPolicyLinks,
  type CheckoutPolicyDocument,
} from "@/components/checkout/checkout-policy-links";
import { appConfig } from "@/config/app.config";
import type { CheckoutSettings } from "@/lib/checkout/checkout-config";
import { getStorefrontSettings } from "@/lib/storefront/storefront-settings";
import { sanitizeHtml } from "@/lib/sanitize";
import {
  fillContentPlaceholders,
  windowPlaceholders,
  RETURN_WINDOW_WORDING,
} from "@/lib/site-config/content-pages-config";
import {
  legalHtmlText,
  type LegalPageKey,
} from "@/lib/site-config/legal-pages";

interface CheckoutChromeProps {
  locale: string;
  settings: CheckoutSettings;
  brand: {
    storeName: string;
    logoUrl: string;
    darkModeLogoUrl: string;
    faviconUrl?: string;
  };
  children: React.ReactNode;
}

function resolveLegalPageKey(href: string, label: string): LegalPageKey | null {
  const path = href.toLowerCase().trim();
  const text = label.toLowerCase().trim();
  if (path.includes("return") || path.includes("refund") || text.includes("refund") || text.includes("return")) {
    return "returns";
  }
  if (path.includes("privacy") || text.includes("privacy")) {
    return "privacy";
  }
  if (path.includes("affiliate") || text.includes("affiliate")) {
    return "affiliate-terms";
  }
  if (path.includes("terms") || text.includes("terms")) {
    return "terms";
  }
  if (path.includes("cookie") || text.includes("cookie")) {
    return "cookies";
  }
  if (path.includes("accessib") || text.includes("accessib")) {
    return "accessibility";
  }
  return null;
}

function demotePolicyHeadings(html: string): string {
  return html.replace(
    /<(\/?)h([1-6])\b/gi,
    (_match, slash: string, level: string) =>
      `<${slash}h${Math.min(6, Math.max(3, Number(level) + 1))}`,
  );
}

/**
 * Clean, lag-free Checkout Chrome (Storify v3.5.0):
 * - Background: Exclusive React Bits LiquidEther using the store's primary colors.
 * - Header: Centered, transparent, box-free larger store logo only.
 * - Footer: Compact trusted footer with real formatted policy popups pre-loaded
 *   on the server directly from store legal pages (Refund, Privacy, Terms).
 */
export async function CheckoutChrome({
  locale,
  settings,
  brand,
  children,
}: CheckoutChromeProps) {
  const storeName = brand.storeName.trim() || appConfig.name;
  const logoUrl = brand.logoUrl.trim();
  const darkLogoUrl = brand.darkModeLogoUrl.trim();
  const visiblePolicyLinks = (settings.policyLinks ?? []).filter(
    (link) => link.visible,
  );

  // Resolve real formatted legal content directly from storefront settings
  // (exact same engine as LegalPageView — preserves bold, headings, lists, etc.).
  const storefrontSettings = await getStorefrontSettings();
  const placeholders = {
    storeName: storefrontSettings.storeName || storeName,
    returnWindow: RETURN_WINDOW_WORDING,
    ...windowPlaceholders(storefrontSettings.returnWindowDays),
  };
  const fill = (value: string) => fillContentPlaceholders(value, placeholders);

  const resolvedPolicies: CheckoutPolicyDocument[] = visiblePolicyLinks.map(
    (link) => {
      const key = resolveLegalPageKey(link.href, link.label);
      const page = key ? storefrontSettings.contentPages?.[key] : undefined;

      if (!page) {
        return {
          label: link.label,
          href: link.href,
          title: link.label,
          intro: "",
          updated: "",
          sections: [],
        };
      }

      const title = fill(page.title).trim() || link.label;
      const intro = fill(page.intro).trim();
      const updated = page.updatedAt
        ? new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(
            new Date(page.updatedAt),
          )
        : "";
      const sections = (page.sections ?? [])
        .filter((section) => section.visible)
        .map((section) => ({
          title: fill(section.title).trim(),
          html: demotePolicyHeadings(sanitizeHtml(fill(section.content))),
        }))
        .filter(
          (section) =>
            section.title ||
            legalHtmlText(section.html) ||
            /<img\b/i.test(section.html),
        );

      return {
        label: link.label,
        href: link.href,
        title,
        intro,
        updated,
        sections,
      };
    },
  );

  return (
    <div className="relative isolate flex min-h-dvh flex-col">
      <style>{`[data-store-chrome]{display:none !important}`}</style>

      {/* Exclusive Checkout LiquidEther WebGL background */}
      <CheckoutLiquidEtherBackground />

      {/* Centered Transparent Logo-Only Header */}
      <header className="relative z-20 w-full bg-transparent pt-5 pb-4">
        <div className="mx-auto flex w-full max-w-[540px] items-center justify-center px-4">
          <Link
            href="/"
            className="inline-flex items-center justify-center transition-opacity hover:opacity-85"
            aria-label={storeName}
          >
            {logoUrl ? (
              <>
                <AppImage
                  src={logoUrl}
                  alt={storeName}
                  width={200}
                  height={48}
                  className={
                    darkLogoUrl
                      ? "h-10 w-auto max-w-[200px] object-contain sm:h-11 dark:hidden"
                      : "h-10 w-auto max-w-[200px] object-contain sm:h-11"
                  }
                  priority
                />
                {darkLogoUrl ? (
                  <AppImage
                    src={darkLogoUrl}
                    alt={storeName}
                    width={200}
                    height={48}
                    className="hidden h-10 w-auto max-w-[200px] object-contain sm:h-11 dark:block"
                    priority
                  />
                ) : null}
              </>
            ) : (
              <span className="inline-flex items-center gap-2">
                <Store className="h-6 w-6 text-foreground" />
                <span className="text-xl font-bold tracking-tight text-foreground">
                  {storeName}
                </span>
              </span>
            )}
          </Link>
        </div>
      </header>

      <main className="relative z-10 flex-1">{children}</main>

      {/* Compact trusted checkout footer directly below checkout actions */}
      <footer className="relative z-10 mt-2 overflow-hidden border-t border-border/40 bg-transparent py-5">
        {logoUrl ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center select-none"
          >
            <AppImage
              src={logoUrl}
              alt=""
              width={280}
              height={84}
              className={
                darkLogoUrl
                  ? "h-16 w-auto max-w-[68%] object-contain opacity-[0.06] grayscale dark:hidden"
                  : "h-16 w-auto max-w-[68%] object-contain opacity-[0.06] grayscale"
              }
            />
            {darkLogoUrl ? (
              <AppImage
                src={darkLogoUrl}
                alt=""
                width={280}
                height={84}
                className="hidden h-16 w-auto max-w-[68%] object-contain opacity-[0.075] grayscale dark:block"
              />
            ) : null}
          </div>
        ) : null}

        <div className="container relative z-10 mx-auto flex flex-col items-center justify-center gap-2.5 px-4 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>100% protected checkout</span>
          </span>

          <CheckoutFooterTrustBar />

          <CheckoutPolicyLinks policies={resolvedPolicies} />

          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} {storeName}
          </p>
        </div>
      </footer>
    </div>
  );
}
