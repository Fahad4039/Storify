import Link from "@/components/language/link";
import { ShieldCheck, Store } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { CheckoutLiquidEtherBackground } from "@/components/checkout/checkout-liquid-ether-background";
import { CheckoutFooterTrustBar } from "@/components/checkout/checkout-footer-trust-bar";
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
 * Clean, lag-free Checkout Chrome (Storify v3.4.9):
 * - Background: Exclusive React Bits LiquidEther using the store's primary colors
 *   (old site-wide ambient backdrop is disabled on checkout).
 * - Header: Centered, transparent, box-free larger store logo only (no "Checkout"
 *   label, no slash, no profile icon).
 * - Footer: Compact trusted footer right below checkout actions.
 */
export async function CheckoutChrome({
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

  return (
    <div className="relative isolate flex min-h-dvh flex-col">
      <style>{`[data-store-chrome]{display:none !important}`}</style>

      {/* Exclusive Checkout LiquidEther WebGL background */}
      <CheckoutLiquidEtherBackground />

      {/* Centered Transparent Logo-Only Header (no box, no Checkout word, no profile icon) */}
      <header className="relative z-20 w-full bg-transparent pt-5 pb-2">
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
