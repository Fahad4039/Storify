import Link from "@/components/language/link";
import { getTranslations } from "next-intl/server";
import { ShieldCheck, ShoppingBag, Store } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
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
  };
  children: React.ReactNode;
}

/**
 * Focused, mobile-friendly Checkout Chrome (Storify v3.4.5):
 * - Always hides the main storefront header, footer, and floating extras so
 *   checkout stays clean and distraction-free.
 * - Unpinned simple logo header with breathing room above the form.
 * - Trusted footer showing "100% protected checkout", followed by payment
 *   gateways + social media icons, then the legal policy links below them.
 */
export async function CheckoutChrome({
  locale,
  settings,
  brand,
  children,
}: CheckoutChromeProps) {
  const t = await getTranslations({ locale });
  const storeName = brand.storeName.trim() || appConfig.name;
  const logoUrl = brand.logoUrl.trim();
  const darkLogoUrl = brand.darkModeLogoUrl.trim();
  const visiblePolicyLinks = (settings.policyLinks ?? []).filter(
    (link) => link.visible,
  );

  return (
    <>
      <style>{`[data-store-chrome]{display:none !important}`}</style>

      {/* Unpinned minimal checkout header with clean top spacing */}
      <header className="relative z-10 w-full bg-transparent pt-5 pb-3">
        <div className="container mx-auto flex items-center justify-between gap-4 px-4">
          <div className="w-9 shrink-0" aria-hidden="true" />
          <Link
            href="/"
            className="flex min-w-0 items-center justify-center gap-2"
            aria-label={storeName}
          >
            {logoUrl ? (
              <>
                <AppImage
                  src={logoUrl}
                  alt={storeName}
                  className={
                    darkLogoUrl
                      ? "h-8 w-auto max-w-[165px] object-contain dark:hidden"
                      : "h-8 w-auto max-w-[165px] object-contain"
                  }
                  width={150}
                  height={32}
                  priority
                />
                {darkLogoUrl ? (
                  <AppImage
                    src={darkLogoUrl}
                    alt={storeName}
                    className="hidden h-8 w-auto max-w-[165px] object-contain dark:block"
                    width={150}
                    height={32}
                    priority
                  />
                ) : null}
              </>
            ) : (
              <>
                <Store className="h-6 w-6 shrink-0 text-store-link" />
                <span className="truncate text-xl font-bold">{storeName}</span>
              </>
            )}
          </Link>

          <Link
            href="/cart"
            aria-label={t("checkout.editCart")}
            title={t("checkout.editCart")}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground active:scale-95"
          >
            <ShoppingBag className="h-5 w-5" />
          </Link>
        </div>
      </header>

      {children}

      {/* Separate unpinned trusted checkout footer with subtle large main logo behind it */}
      <footer className="relative mt-8 overflow-hidden border-t border-border/40 bg-transparent py-10">
        {logoUrl ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center select-none"
          >
            <AppImage
              src={logoUrl}
              alt=""
              width={320}
              height={96}
              className={
                darkLogoUrl
                  ? "h-20 w-auto max-w-[72%] object-contain opacity-[0.065] grayscale dark:hidden"
                  : "h-20 w-auto max-w-[72%] object-contain opacity-[0.065] grayscale"
              }
            />
            {darkLogoUrl ? (
              <AppImage
                src={darkLogoUrl}
                alt=""
                width={320}
                height={96}
                className="hidden h-20 w-auto max-w-[72%] object-contain opacity-[0.08] grayscale dark:block"
              />
            ) : null}
          </div>
        ) : null}

        <div className="container relative z-10 mx-auto flex flex-col items-center justify-center gap-3 px-4 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>100% protected checkout</span>
          </span>

          {/* Payment icons & Social media icons (same as StoreFooter) */}
          <CheckoutFooterTrustBar />

          {/* Policy links moved below Payment & Social icons */}
          {visiblePolicyLinks.length > 0 ? (
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-1">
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
    </>
  );
}
