import Link from "@/components/language/link";
import { ShieldCheck, Store } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { CheckoutBeamsBackground } from "@/components/checkout/checkout-beams-background";
import { CheckoutFooterTrustBar } from "@/components/checkout/checkout-footer-trust-bar";
import { CheckoutProfileMenu } from "@/components/checkout/checkout-header-controls";
import { ElectronicsSectionHeading } from "@/components/store/sections/themes/electronics-section-heading";
import { appConfig } from "@/config/app.config";
import type { CheckoutSettings } from "@/lib/checkout/checkout-config";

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

/**
 * Focused, glass-pill Checkout Chrome (Storify v3.4.8):
 * - Background: React Bits Beams WebGL2 shader (jade preset) scoped strictly to checkout.
 * - Header: Single combined rounded glass pill box containing [Favicon / Checkout]
 *   matching the storefront's floating pill aesthetic, with the user's real DP
 *   profile icon completely separate on the right (no primary color).
 * - Footer: Tightly spaced trusted footer ("100% protected checkout", payment &
 *   social icons, policy links) with no awkward gap below the checkout actions.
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
  const faviconUrl = (brand.faviconUrl || "").trim();
  const visiblePolicyLinks = (settings.policyLinks ?? []).filter(
    (link) => link.visible,
  );

  return (
    <div className="relative isolate flex min-h-dvh flex-col">
      <style>{`[data-store-chrome]{display:none !important}`}</style>

      {/* Checkout-only React Bits Beams background */}
      <CheckoutBeamsBackground />

      {/* Floating Glass Pill Header: [Favicon / Checkout] mixup box (left) | Separate real DP (right) */}
      <header className="relative z-20 w-full bg-transparent pt-3.5 pb-1.5">
        <div className="mx-auto flex w-full max-w-[540px] items-center justify-between gap-3 px-4">
          <div className="inline-flex min-w-0 items-center gap-2.5 rounded-full border border-border/60 bg-background/75 px-3.5 py-1.5 shadow-sm backdrop-blur-xl dark:bg-background/60">
            <Link
              href="/"
              className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full"
              aria-label={storeName}
            >
              {faviconUrl ? (
                <AppImage
                  src={faviconUrl}
                  alt={storeName}
                  width={24}
                  height={24}
                  className="h-6 w-6 object-contain"
                  priority
                />
              ) : logoUrl ? (
                <AppImage
                  src={logoUrl}
                  alt={storeName}
                  width={24}
                  height={24}
                  className="h-6 w-6 object-contain"
                  priority
                />
              ) : (
                <Store className="h-4 w-4 text-foreground" />
              )}
            </Link>

            <span
              aria-hidden="true"
              className="select-none text-sm font-medium text-muted-foreground/70"
            >
              /
            </span>

            <ElectronicsSectionHeading
              title="Checkout"
              as="h1"
              className="truncate text-left text-[16px] leading-snug sm:text-[18px]"
            />
          </div>

          <CheckoutProfileMenu locale={locale} />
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

          {/* Payment icons & Social media icons */}
          <CheckoutFooterTrustBar />

          {/* Policy links */}
          {visiblePolicyLinks.length > 0 ? (
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-0.5">
              {visiblePolicyLinks.map((link, index) =>
                link.href.startsWith("/") ? (
                  <Link
                    key={`${link.href}-${index}`}
                    href={`${link.href}`}
                    className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                ) : (
                  <a
                    key={`${link.href}-${index}`}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                  >
                    {link.label}
                  </a>
                ),
              )}
            </div>
          ) : null}

          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} {storeName}
          </p>
        </div>
      </footer>
    </div>
  );
}
