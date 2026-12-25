"use client";

import { DEVICES, resolveDimensions, responsivePaddingStyle, viewportStyle } from "@/lib/site-config/responsive-dimensions";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Facebook,
  Instagram,
  Link2,
  Linkedin,
  Mail,
  MapPin,
  Phone,
  Store,
  Twitter,
  Youtube,
} from "lucide-react";
import { ArrowUpRight } from "lucide-react";
import { StylishAccordionIcon } from "@/components/ui/stylish-accordion-icon";
import { ElectronicsSectionHeading } from "@/components/store/sections/themes/electronics-section-heading";
import { AutoMarqueeLine } from "@/components/products/auto-marquee-line";
import Link from "@/components/language/link";
import { useTranslations } from "next-intl";
import { appConfig } from "@/config/app.config";
import { type Locale } from "@/config/i18n.config";
import { AppImage } from "@/components/ui/app-image";
import { useAppTheme } from "@/providers/theme-provider";
import { useAppSettings } from "@/providers/app-settings-provider";
import { useRenderNow } from "@/components/store/render-clock";
import { useVendorSignupVisible } from "@/hooks/use-vendor-signup-visible";
import { isVendorSignupHref } from "@/lib/vendors/vendor-signup-links";
import {
  getDefaultFooterSettings,
  resolveFooterContactDetails,
  resolveFooterLogoUrl,
  resolveFooterLogoWidths,
  type FooterSettings,
} from "@/lib/site-config/footer-config";
import type { LogoWidths } from "@/lib/site-config/header-config";
import {
  footerLayoutFromSettings,
  resolveFooterLayout,
  type FooterLayout,
  type FooterLayoutColumn,
  type FooterLayoutItem,
  type FooterLayoutRow,
  type FooterLinksItem,
} from "@/lib/site-config/footer-layout";
import { cn } from "@/lib/utils";
import { FooterNewsletter } from "@/components/layout/store-footer/footer-newsletter";
import {
  FooterBackToTop,
  FooterCurrencyPill,
  FooterLanguagePill,
} from "@/components/layout/store-footer/footer-controls";
import { OPEN_COOKIE_SETTINGS_EVENT } from "@/components/consent/cookie-consent-banner";

interface FooterColumn {
  title: string;
  links: { label: string; href: string; target?: string }[];
}

interface StoreFooterProps {
  locale: Locale;
  columns?: FooterColumn[];
  footerSettings?: FooterSettings;
  /** headerLogoWidths() of the header this footer sits under. */
  headerLogoWidths: LogoWidths;
  /** "Become a rider", while the store takes rider applications through the website. */
  riderLink?: { label: string; href: string };
}

/**
 * The layout with one more link in its third link list (the company's, in the
 * footer a store starts with), or its last. Whatever the store built, the
 * link is on the page, once.
 */
function withRiderLink(layout: FooterLayout, link: { label: string; href: string }): FooterLayout {
  const lists = layout.rows.flatMap((row) => row.columns.flatMap((column) => column.items.filter((item) => item.type === "links")));
  const target = lists[Math.min(2, lists.length - 1)];
  if (!target) return layout;
  return {
    ...layout,
    rows: layout.rows.map((row) => ({
      ...row,
      columns: row.columns.map((column) => ({
        ...column,
        items: column.items.map((item) =>
          item === target && item.type === "links"
            ? { ...item, links: [...item.links, { id: "rider-entry", label: link.label, url: link.href }] }
            : item,
        ),
      })),
    })),
  };
}

function FooterAccordionCard({
  title,
  open,
  onToggle,
  headingStyle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  headingStyle?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <div className="w-full rounded-2xl bg-foreground/[0.03] px-3.5 transition-colors dark:bg-white/[0.04]">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 py-3 text-left text-foreground transition-colors active:opacity-80"
        style={headingStyle}
      >
        <ElectronicsSectionHeading
          title={title}
          as="span"
          className="text-left text-[17px] leading-snug sm:text-[18px]"
        />
        <StylishAccordionIcon open={open} />
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            key="accordion-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="flex flex-col items-start pb-3 pt-0.5 text-left">
              {children}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

const TikTokIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5.8 20.1a6.34 6.34 0 0 0 10.86-4.43V9.84a8.16 8.16 0 0 0 4.77 1.52V8.07a4.85 4.85 0 0 1-1.84-1.38z" />
  </svg>
);

const WhatsAppIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
  </svg>
);

/** A bare phone number becomes a wa.me link; anything else is kept as typed. */
function whatsappHref(value: string | undefined): string {
  const raw = value?.trim() ?? "";
  if (/^\+?[\d\s()-]+$/.test(raw)) {
    const digits = raw.replace(/\D/g, "");
    return digits ? `https://wa.me/${digits}` : "";
  }
  return raw;
}

export function StoreFooter({
  locale,
  columns,
  footerSettings,
  headerLogoWidths,
  riderLink,
}: StoreFooterProps) {
  const t = useTranslations();
  const {
    storeName,
    storeDescription,
    storeEmail,
    storePhone,
    storeAddress,
    logoUrl,
    darkModeLogoUrl,
    socialLinks,
  } = useAppSettings();
  const { isDark } = useAppTheme();
  // "Become a Vendor" is for shoppers; see lib/vendors/vendor-signup-links.ts.
  const showVendorSignup = useVendorSignupVisible();
  const pathname = usePathname();
  const [openAccordionId, setOpenAccordionId] = useState<string | null>(null);
  const [clickedLinkKey, setClickedLinkKey] = useState<string | null>(null);
  const [bottomTickerMode, setBottomTickerMode] = useState<"payments" | "social">("payments");
  const tickerSwipeStartY = useRef<number | null>(null);
  const toggleAccordion = (id: string) =>
    setOpenAccordionId((prev) => (prev === id ? null : id));

  // Storify v3.4.1: Auto-close any open footer dropdown whenever user navigates to another page
  useEffect(() => {
    setOpenAccordionId(null);
    setClickedLinkKey(null);
  }, [pathname]);

  const resolvedStoreName =
    typeof storeName === "string" && storeName.trim()
      ? storeName
      : appConfig.name;
  const resolvedDescription =
    typeof storeDescription === "string" && storeDescription.trim()
      ? storeDescription
      : appConfig.description;
  const footerBrand = footerSettings?.brand ?? getDefaultFooterSettings().brand;
  const footerLogoAlt = footerBrand.logoAlt.trim();
  const footerDescription = footerBrand.description.trim();
  const activeColors = isDark
    ? footerSettings?.colors.dark
    : footerSettings?.colors.light;
  // ONE rule for the artwork and ONE for the size, shared with the admin's
  // footer preview — see resolveFooterLogoUrl / resolveFooterLogoWidths.
  const currentLogoUrl = resolveFooterLogoUrl({
    brand: footerBrand,
    storeLogoUrl: typeof logoUrl === "string" ? logoUrl : "",
    storeDarkLogoUrl:
      typeof darkModeLogoUrl === "string" ? darkModeLogoUrl : "",
    isDark,
    backgroundColor: activeColors?.backgroundColor ?? "",
  });
  const logoWidths = resolveFooterLogoWidths(
    footerBrand.logoSize,
    headerLogoWidths,
  );
  const resolvedFooterDescription = footerDescription || resolvedDescription;
  const resolvedContact = footerSettings
    ? resolveFooterContactDetails(footerSettings.contact, {
        phone: storePhone || "",
        email: storeEmail || "",
        address: storeAddress || "",
      })
    : {
        phone: storePhone?.trim() || "",
        email: storeEmail?.trim() || "",
        address: storeAddress?.trim() || "",
      };
  const footerStyle = activeColors
    ? ({
        "--footer-bg": activeColors.backgroundColor,
        "--footer-text": activeColors.textColor,
        "--footer-muted": activeColors.mutedTextColor,
        "--footer-border": activeColors.borderColor,
        "--footer-accent": activeColors.accentColor,
      } as CSSProperties)
    : undefined;
  const contentClass = "chrome-responsive-container";
  const resolveHref = (raw: string) => {
    if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;
    if (raw.startsWith("/")) {
      return raw.startsWith(`/${locale}`) ? raw : `/${locale}${raw}`;
    }
    return `/${locale}/${raw}`;
  };

  const fallbackShop: FooterColumn = {
    title: t("common.products"),
    links: [
      { label: t("nav.products"), href: "/products" },
      { label: t("nav.categories"), href: "/categories" },
      { label: t("nav.vendors"), href: "/vendors" },
      { label: t("nav.deals"), href: "/deals" },
      { label: t("nav.newArrivals"), href: "/new-arrivals" },
    ],
  };
  const fallbackSupport: FooterColumn = {
    title: t("nav.help"),
    links: [
      { label: "Track Order", href: "/track-order" },
      { label: t("nav.faq"), href: "/faq" },
      { label: t("footer.shippingInfo"), href: "/shipping" },
      { label: t("footer.returns"), href: "/returns" },
    ],
  };
  const fallbackCompany: FooterColumn = {
    title: resolvedStoreName,
    links: [
      { label: t("nav.aboutUs"), href: "/about" },
      { label: t("footer.careers"), href: "/careers" },
      { label: t("footer.press"), href: "/press" },
      { label: t("footer.blog"), href: "/blog" },
    ],
  };
  const fallbackLegal: FooterColumn = {
    title: "Legal",
    links: [
      { label: t("footer.termsOfService"), href: "/terms" },
      { label: t("footer.privacyPolicy"), href: "/privacy" },
      { label: t("footer.cookiePolicy"), href: "/cookies" },
      { label: t("footer.accessibility"), href: "/accessibility" },
    ],
  };

  const finalColumns =
    columns && columns.length > 0
      ? columns
      : [fallbackShop, fallbackSupport, fallbackCompany, fallbackLegal];

  const footerSocialLinks = footerSettings?.social.links;
  const socialItems = [
    {
      icon: Facebook,
      href: footerSocialLinks?.facebookUrl || socialLinks.facebookUrl,
      label: "Facebook",
    },
    {
      icon: Twitter,
      href: footerSocialLinks?.twitterUrl || socialLinks.twitterUrl,
      label: "Twitter",
    },
    {
      icon: Instagram,
      href: footerSocialLinks?.instagramUrl || socialLinks.instagramUrl,
      label: "Instagram",
    },
    {
      icon: Youtube,
      href: footerSocialLinks?.youtubeUrl || socialLinks.youtubeUrl,
      label: "YouTube",
    },
    {
      icon: Linkedin,
      href: footerSocialLinks?.linkedinUrl || socialLinks.linkedinUrl,
      label: "LinkedIn",
    },
    {
      icon: TikTokIcon,
      href: footerSocialLinks?.tiktokUrl || socialLinks.tiktokUrl,
      label: "TikTok",
    },
    // Footer-only: Branding keeps no WhatsApp or extra link of its own.
    {
      icon: WhatsAppIcon,
      href: whatsappHref(footerSocialLinks?.whatsappUrl),
      label: "WhatsApp",
    },
    {
      icon: Link2,
      href: footerSocialLinks?.websiteUrl,
      label: "Link",
    },
  ].filter((s) => typeof s.href === "string" && s.href.trim().length > 0);
  // The render's year, in UTC on both sides: a cached page hydrates on a
  // different day than it was drawn, in a different time zone.
  const currentYear = new Date(useRenderNow()).getUTCFullYear();
  const mutedStyle = activeColors
    ? ({ color: "var(--footer-muted)" } as CSSProperties)
    : undefined;
  const headingStyle = activeColors
    ? ({ color: "var(--footer-text)" } as CSSProperties)
    : undefined;

  /**
   * WHAT to draw, as a layout. A store that has built one gets theirs; one
   * that has not gets the arrangement its settings already describe, which
   * is the footer it already had — see footerLayoutFromSettings. There is
   * one renderer either way: a second "legacy" path would be a second
   * footer to keep in step, and the two would drift.
   */
  const layout = useMemo(() => {
    const baseLayout = footerSettings
      ? resolveFooterLayout(footerSettings.builder, footerSettings)
      : fallbackLayout(finalColumns);
    return riderLink ? withRiderLink(baseLayout, riderLink) : baseLayout;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [footerSettings, columns, riderLink, resolvedStoreName]);

  const shownLinks = (links: FooterLinksItem["links"]) =>
    links.filter(
      (link) =>
        link.label && (showVendorSignup || !isVendorSignupHref(link.url)),
    );
  /**
   * The Cookie settings link is not a builder item — it is on the page
   * whatever the merchant configured, see consent.*. A footer whose last row
   * carries a line of links (Privacy, Returns…) gets it at the end of that
   * line, as one more of them; any other footer, on a line of its own below.
   */
  const allLinkItems = layout.rows.flatMap((row) =>
    row.columns.flatMap((column) =>
      column.items.filter(
        (item): item is FooterLinksItem =>
          item.type === "links" && shownLinks(item.links).length > 0,
      ),
    ),
  );
  const dropdownLinkItems = allLinkItems.filter(
    (item) => item.direction !== "row" && Boolean(item.title),
  );
  const cookieHostId = (
    dropdownLinkItems.at(-1) ?? allLinkItems.at(-1)
  )?.id;
  const openCookieSettings = () =>
    window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT));

  /** One item, in the markup the footer has always drawn it with. */
  const renderItem = (item: FooterLayoutItem) => {
    const inset = responsivePaddingStyle(item);
    switch (item.type) {
      case "brand":
        return (
          <Link
            key={item.id}
            href="/"
            className="flex w-full items-center justify-start gap-2"
            style={inset}
          >
            {currentLogoUrl ? (
              // Sized by WIDTH, as the header sizes its logo. Matching the
              // header copies its two recipes exactly: the compact bar's
              // 32px-tall box below `lg`, the brand item's width-only box
              // from `lg` up.
              <span
                className={cn(
                  "relative block max-w-full footer-responsive-logo",
                )}
                style={
                  {
                    ...Object.fromEntries(DEVICES.map((device) => [
                      `--footer-logo-height-${device}`, device !== "desktop" && resolveDimensions(item, device).size === 0 ? "32px" : "auto",
                    ])),
                    ...Object.fromEntries(DEVICES.map((device) => {
                      const sizes = resolveFooterLogoWidths(resolveDimensions(item, device).size, headerLogoWidths);
                      return [`--footer-logo-${device}`, `${device === "desktop" ? sizes.desktop : device === "tablet" ? sizes.tablet ?? sizes.mobile : sizes.mobile}px`];
                    })),
                  } as CSSProperties
                }
              >
                <AppImage
                  src={currentLogoUrl}
                  alt={footerLogoAlt || resolvedStoreName}
                  className={cn(
                    "w-full object-contain object-center footer-responsive-logo-image",
                  )}
                  width={Math.round(logoWidths.desktop)}
                  height={Math.round(logoWidths.desktop / 4)}
                />
              </span>
            ) : (
              <>
                <Store
                  className="h-6 w-6 text-store-link"
                  style={
                    activeColors
                      ? ({ color: "var(--footer-accent)" } as CSSProperties)
                      : undefined
                  }
                />
                <span className="text-xl font-bold">{resolvedStoreName}</span>
              </>
            )}
          </Link>
        );
      case "text":
        return (
          <p
            key={item.id}
            className="max-w-md text-left text-xs leading-relaxed text-muted-foreground/85 sm:text-[13px]"
            style={{ ...mutedStyle, ...inset }}
          >
            {item.text.trim() || resolvedFooterDescription}
          </p>
        );
      case "contact": {
        const contactItems = (
          <div className="flex flex-col items-start space-y-1.5 text-left text-xs text-muted-foreground sm:text-[13px]" style={mutedStyle}>
            {resolvedContact.phone && item.showPhone ? (
              <a
                href={`tel:${resolvedContact.phone.replace(/\s+/g, "")}`}
                className="inline-flex items-center justify-center gap-1.5 transition-colors hover:text-foreground"
              >
                <Phone className="h-3.5 w-3.5 shrink-0 opacity-70" />
                <span>{resolvedContact.phone}</span>
              </a>
            ) : null}
            {resolvedContact.email && item.showEmail ? (
              <a
                href={`mailto:${resolvedContact.email}`}
                className="inline-flex items-center justify-center gap-1.5 transition-colors hover:text-foreground"
              >
                <Mail className="h-3.5 w-3.5 shrink-0 opacity-70" />
                <span>{resolvedContact.email}</span>
              </a>
            ) : null}
            {resolvedContact.address && item.showAddress ? (
              <div className="inline-flex items-center justify-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 opacity-70" />
                <span>{resolvedContact.address}</span>
              </div>
            ) : null}
          </div>
        );
        const contactAccordionKey = `contact:${(item.title || "contact").trim().toLowerCase()}`;
        return (
          <div key={contactAccordionKey} className="w-full" style={inset}>
            <FooterAccordionCard
              title={item.title || "Contact"}
              open={openAccordionId === contactAccordionKey}
              onToggle={() => toggleAccordion(contactAccordionKey)}
              headingStyle={headingStyle}
            >
              {contactItems}
            </FooterAccordionCard>
          </div>
        );
      }
      case "links": {
        // A column sourced from a reusable menu has already had its links
        // resolved server-side (resolveFooterMenuColumns), which is why the
        // item carries both and reads whichever it was given.
        const links = shownLinks(item.links);
        if (links.length === 0) return null;
        const isDropdownLinks = item.direction !== "row" && Boolean(item.title);
        const linkList = (
          <ul
            className={
              item.direction === "row"
                ? "flex flex-wrap items-center justify-start gap-x-4 gap-y-1.5 text-left"
                : "flex w-full flex-col items-stretch space-y-1 text-left"
            }
          >
            {links.map((link, linkIdx) => {
              const linkKey = `${link.id}-${linkIdx}`;
              const isClicked = clickedLinkKey === linkKey;
              return (
                <li key={linkKey} className={isDropdownLinks ? "w-full" : undefined}>
                  <Link
                    href={resolveHref(link.url)}
                    prefetch={true}
                    onClick={() => {
                      setClickedLinkKey(linkKey);
                      setOpenAccordionId(null);
                    }}
                    className={cn(
                      "storify-footer-link group inline-flex items-center gap-1.5 rounded-lg py-1.5 text-xs text-muted-foreground underline decoration-current/45 underline-offset-4 transition-colors active:scale-[0.98] hover:text-foreground sm:text-sm",
                      isClicked && "storify-footer-link-clicked text-foreground",
                    )}
                    style={mutedStyle}
                  >
                    <span className="truncate">{link.label}</span>
                    <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden">
                      <ArrowUpRight
                        className={cn(
                          "h-3.5 w-3.5 shrink-0 opacity-70 transition-transform duration-200",
                          isClicked && "storify-footer-arrow-replay opacity-100",
                        )}
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                </li>
              );
            })}
            {item.id === cookieHostId ? (
              <li className={isDropdownLinks ? "w-full" : undefined}>
                <button
                  type="button"
                  onClick={() => {
                    setClickedLinkKey("cookie-settings");
                    openCookieSettings();
                  }}
                  className={cn(
                    "storify-footer-link group inline-flex items-center gap-1.5 rounded-lg py-1.5 text-xs text-muted-foreground underline decoration-current/45 underline-offset-4 transition-colors active:scale-[0.98] hover:text-foreground sm:text-sm",
                    clickedLinkKey === "cookie-settings" && "storify-footer-link-clicked text-foreground",
                  )}
                  style={mutedStyle}
                >
                  <span className="truncate">{t("consent.footerLink")}</span>
                  <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden">
                    <ArrowUpRight
                      className={cn(
                        "h-3.5 w-3.5 shrink-0 opacity-70 transition-transform duration-200",
                        clickedLinkKey === "cookie-settings" && "storify-footer-arrow-replay opacity-100",
                      )}
                      aria-hidden="true"
                    />
                  </span>
                </button>
              </li>
            ) : null}
          </ul>
        );

        if (item.direction !== "row" && item.title) {
          const linksAccordionKey = `links:${item.title.trim().toLowerCase()}:${links.map((l) => l.url).join("|")}`;
          return (
            <div key={linksAccordionKey} style={inset} className="w-full">
              <FooterAccordionCard
                title={item.title}
                open={openAccordionId === linksAccordionKey}
                onToggle={() => toggleAccordion(linksAccordionKey)}
                headingStyle={headingStyle}
              >
                {linkList}
              </FooterAccordionCard>
            </div>
          );
        }

        return (
          <div key={item.id} style={inset} className="w-full text-left">
            {item.title ? (
              <h4 className="mb-2 text-left text-[13.5px] font-semibold text-foreground" style={headingStyle}>
                {item.title}
              </h4>
            ) : null}
            {linkList}
          </div>
        );
      }
      case "copyright": {
        const parts = [
          item.showYear ? currentYear : null,
          item.showStoreName ? resolvedStoreName : null,
        ].filter(Boolean);
        return (
          <div
            key={item.id}
            className="flex w-full flex-col items-start justify-start gap-1 text-left pt-1"
            style={inset}
          >
            <p
              className="text-left text-[11.5px] text-muted-foreground/75"
              style={mutedStyle}
            >
              {"\u00a9"} {parts.join(" ")}
              {parts.length > 0 ? ". " : ""}
              {item.text.trim() || t("common.allRightsReserved")}
            </p>
          </div>
        );
      }
      case "payments": {
        const logos = item.logos.filter((logo) => logo.imageUrl.trim());
        const strip = item.imageUrl.trim() ? (
          <AppImage
            key={item.id}
            src={item.imageUrl}
            alt={item.imageAlt || "Payment methods"}
            width={240}
            height={40}
            className="h-8 max-w-[240px] object-contain"
            style={logos.length === 0 && !item.title ? inset : undefined}
          />
        ) : null;
        // The block as it has always drawn: the strip alone, nothing around it.
        if (logos.length === 0 && !item.title) return strip;
        if (!strip && logos.length === 0) return null;
        // Centred or end-aligned logos need the column's width to move in;
        // packed at the start they keep to their own, as they always did.
        const spread = item.logosAlign !== "start";
        return (
          <div
            key={item.id}
            className={cn(
              "flex flex-wrap items-center gap-x-8 gap-y-3",
              spread && "w-full",
            )}
            style={inset}
          >
            {item.title ? (
              <p className="text-base font-semibold" style={headingStyle}>
                {item.title}
              </p>
            ) : null}
            {strip}
            {logos.length > 0 ? (
              <div
                className={cn(
                  "flex flex-wrap items-center gap-2.5",
                  spread && "flex-1",
                )}
                style={spread ? { justifyContent: FLOW_JUSTIFY[item.logosAlign] } : undefined}
              >
                {logos.map((logo) => (
                  <AppImage
                    key={logo.id}
                    src={logo.imageUrl}
                    alt={logo.imageAlt || "Payment method"}
                    width={96}
                    height={40}
                    className="h-9 w-auto max-w-[96px] object-contain"
                  />
                ))}
              </div>
            ) : null}
          </div>
        );
      }
      case "image": {
        if (!item.imageUrl.trim()) return null;
        const picture = (
          <AppImage
            src={item.imageUrl}
            alt={item.imageAlt}
            width={800}
            height={400}
            className="block h-auto w-full"
            style={{ borderRadius: item.radius }}
          />
        );
        const url = item.url.trim();
        if (!url) {
          return (
            <div key={item.id} className="w-full" style={inset}>
              {picture}
            </div>
          );
        }
        return item.newTab ? (
          <a
            key={item.id}
            href={resolveHref(url)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={item.imageAlt || undefined}
            className="block w-full transition-opacity hover:opacity-90"
            style={inset}
          >
            {picture}
          </a>
        ) : (
          <Link
            key={item.id}
            href={resolveHref(url)}
            prefetch={true}
            aria-label={item.imageAlt || undefined}
            className="block w-full transition-opacity hover:opacity-90"
            style={inset}
          >
            {picture}
          </Link>
        );
      }
      case "newsletter":
        return (
          <FooterNewsletter
            key={item.id}
            item={item}
            resolveHref={resolveHref}
            headingStyle={headingStyle}
            mutedStyle={mutedStyle}
            style={inset}
          />
        );
      case "addresses": {
        const addresses = item.addresses.filter((address) => address.text.trim());
        if (addresses.length === 0 && !item.title) return null;
        return (
          <div
            key={item.id}
            className="space-y-5 text-sm text-muted-foreground"
            style={{ ...mutedStyle, ...inset }}
          >
            {item.title ? (
              <p className="font-semibold" style={headingStyle}>
                {item.title}
              </p>
            ) : null}
            {addresses.map((address) => (
              <div key={address.id} className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="whitespace-pre-line">{address.text}</span>
              </div>
            ))}
          </div>
        );
      }
      case "language":
        return <FooterLanguagePill key={item.id} item={item} style={inset} />;
      case "currency":
        return <FooterCurrencyPill key={item.id} item={item} style={inset} />;
      case "backToTop":
        return <FooterBackToTop key={item.id} item={item} style={inset} />;
      case "social":
        return socialItems.length > 0 ? (
          <div key={item.id} className="flex items-center gap-4" style={inset}>
            {socialItems.map((social) => (
              <a
                key={social.label}
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground transition-colors hover:text-store-link"
                style={mutedStyle}
                aria-label={social.label}
              >
                <social.icon className="h-5 w-5" />
              </a>
            ))}
          </div>
        ) : null;
    }
    return null;
  };

  const renderColumn = (column: FooterLayoutColumn, headingGap?: number) => {
    const drawn = column.items.map(renderItem).filter(Boolean);
    if (drawn.length === 0) return null;
    return (
      <div
        key={column.id}
        className={cn(
          "flex min-w-0",
          headingGap !== undefined && "footer-column--aligned",
          headingGap !== undefined &&
            column.items[0]?.type === "links" &&
            "footer-column--links",
          column.flow === "row" ? "flex-wrap items-center" : "flex-col",
          // Mobile-first compact vertical rhythm between brand, tagline & dropdowns.
          "footer-responsive-column max-md:!gap-1",
        )}
        style={{
          ...Object.fromEntries(DEVICES.map((device) => [
            `--footer-span-${device}`, device === "desktop" || device === "mobile" ? "auto" : `span ${column.width > 1 ? 2 : 1}`,
          ])),
          gap: Math.min(headingGap ?? column.gap, 10),
          justifyContent: "flex-start",
          alignItems: "stretch",
        }}
      >
        {headingGap !== undefined && column.items[0]?.type === "brand" ? (
          <>
            {drawn[0]}
            <div
              className="footer-brand-content flex flex-col max-md:!gap-1"
              style={{ gap: column.gap }}
            >
              {drawn.slice(1)}
            </div>
          </>
        ) : drawn}
      </div>
    );
  };

  const renderRow = (row: FooterLayoutRow) => {
    // Only the columns that actually DREW get a track. A column whose items
    // all resolved to nothing — no social URLs set, no payment artwork —
    // would otherwise leave an empty track behind and push its neighbours
    // off their share of the row.
    const drawnColumns = row.columns.filter((column) => renderColumn(column) !== null);
    // Share the logo/heading track in a conventional brand-and-links row.
    // A taller logo then cannot push only the description/contact down.
    const brandColumn = drawnColumns.find(
      (column) => column.items[0]?.type === "brand",
    );
    const alignHeadings = brandColumn && drawnColumns.length > 1 &&
      drawnColumns.every((column) =>
        column.flow === "stack" &&
        column.justify === "start" &&
        column.align.horizontal === "start" &&
        (column === brandColumn ||
          (column.items.length === 1 &&
            column.items[0]?.type === "links" &&
            column.items[0].title &&
            Object.values(column.items[0].padding).every((value) => value === 0))),
      );
    const headingGap = alignHeadings ? brandColumn.gap : undefined;
    const drawn = drawnColumns.map((column) => renderColumn(column, headingGap));
    if (drawn.length === 0) return null;
    const strip = drawnColumns.every((column) => column.width === 1);
    return (
      <div
        key={row.id}
        style={undefined}
      >
        {/* The page gutter (`px-4`) lives on this box and the row's own
            padding on the one inside it. They used to share one element, and
            the row's inline `padding: 48 0` then overwrote the gutter's left
            and right — so on a phone the footer ran flush to the screen
            edge. Now the row's padding adds to the gutter instead. */}
        <div className={contentClass} style={viewportStyle(layout.viewport, footerSettings?.layout.fullWidth ?? false)}>
          <div style={responsivePaddingStyle(row)} className="max-md:!py-1.5 md:!py-2.5">
            <div
              className={cn(
                "footer-row grid max-md:!gap-1",
                alignHeadings && "footer-row--aligned",
                // Mobile-first: every section stacks cleanly line-by-line (1 column) with tight gaps.
                "grid-cols-1 items-start md:grid-cols-[repeat(auto-fit,minmax(190px,1fr))]",
              )}
              style={
                {
                  gap: Math.min(row.gap, 14),
                  ...Object.fromEntries(DEVICES.map((device) => [
                    `--footer-row-span-${device}`, strip || drawnColumns.some((column) => column.responsive?.[device]?.width !== undefined) ? "auto" : undefined,
                  ])),
                  ...Object.fromEntries(DEVICES.map((device) => [
                    `--footer-cols-${device}`, "minmax(0, 1fr)",
                  ])),
                } as CSSProperties
              }
            >
              {drawn}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <motion.footer
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      className="border-0 bg-transparent px-3 pb-[calc(var(--storify-bottom-nav-offset,0px)+1rem)] pt-3 text-left text-foreground sm:px-4 sm:pb-[calc(var(--storify-bottom-nav-offset,0px)+1.5rem)]"
      style={{
        ...footerStyle,
        backgroundColor: "transparent",
        color: activeColors ? "var(--footer-text)" : undefined,
      }}
    >
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[28px] bg-background/60 px-2 py-4 shadow-[0_8px_24px_rgba(0,0,0,0.04)] backdrop-blur-md dark:bg-background/50 sm:px-4 sm:py-5">
        <div className="relative z-10">{layout.rows.map(renderRow)}</div>

        {/* Storify v3.4.1: Full-zoom smooth horizontal Payment & Real Social Media ticker (swipe up/down to switch) */}
        {(() => {
          const paymentMedia: Array<{ id: string; src: string; alt: string }> = [];
          for (const row of layout.rows) {
            for (const col of row.columns) {
              for (const item of col.items) {
                if (item.type === "payments") {
                  if (item.imageUrl.trim()) {
                    paymentMedia.push({
                      id: `${item.id}-strip`,
                      src: item.imageUrl.trim(),
                      alt: item.imageAlt || "Payment methods",
                    });
                  }
                  for (const logo of item.logos) {
                    if (logo.imageUrl.trim()) {
                      paymentMedia.push({
                        id: logo.id,
                        src: logo.imageUrl.trim(),
                        alt: logo.imageAlt || "Payment option",
                      });
                    }
                  }
                }
              }
            }
          }
          // Built-in default real colored payment badges when admin hasn't uploaded custom payment images yet
          const defaultPaymentBadges = [
            { id: "visa", label: "VISA", bg: "#1A1F71", fg: "#FFFFFF" },
            { id: "mastercard", label: "Mastercard", bg: "#EB001B", fg: "#FFFFFF" },
            { id: "applepay", label: "Apple Pay", bg: "#111111", fg: "#FFFFFF" },
            { id: "googlepay", label: "Google Pay", bg: "#4285F4", fg: "#FFFFFF" },
            { id: "paypal", label: "PayPal", bg: "#003087", fg: "#FFFFFF" },
            { id: "cod", label: "Cash on Delivery", bg: "#059669", fg: "#FFFFFF" },
          ];

          const defaultSocialPlatforms = [
            { label: "Facebook", href: footerSocialLinks?.facebookUrl || socialLinks.facebookUrl || "#facebook", icon: Facebook },
            { label: "Instagram", href: footerSocialLinks?.instagramUrl || socialLinks.instagramUrl || "#instagram", icon: Instagram },
            { label: "YouTube", href: footerSocialLinks?.youtubeUrl || socialLinks.youtubeUrl || "#youtube", icon: Youtube },
            { label: "X", href: footerSocialLinks?.twitterUrl || socialLinks.twitterUrl || "#x", icon: Twitter },
            { label: "LinkedIn", href: footerSocialLinks?.linkedinUrl || socialLinks.linkedinUrl || "#linkedin", icon: Linkedin },
          ];

          const effectiveSocial = socialItems.length > 0 ? socialItems : defaultSocialPlatforms;
          const hasCustomPayments = paymentMedia.length > 0;

          const socialBrandColor = (label: string) => {
            const k = label.toLowerCase();
            if (k.includes("facebook")) return { bg: "#1877F2", fg: "#FFFFFF" };
            if (k.includes("instagram")) return { bg: "linear-gradient(135deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)", fg: "#FFFFFF" };
            if (k.includes("youtube")) return { bg: "#FF0000", fg: "#FFFFFF" };
            if (k.includes("linkedin")) return { bg: "#0A66C2", fg: "#FFFFFF" };
            if (k.includes("whatsapp")) return { bg: "#25D366", fg: "#FFFFFF" };
            if (k.includes("tiktok")) return { bg: "#111111", fg: "#FFFFFF" };
            if (k.includes("twitter") || k.includes("x")) return { bg: "#0F1419", fg: "#FFFFFF" };
            return { bg: "var(--primary)", fg: "#FFFFFF" };
          };

          const handleTickerPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
            tickerSwipeStartY.current = e.clientY;
          };
          const handleTickerPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
            if (tickerSwipeStartY.current === null) return;
            const dy = e.clientY - tickerSwipeStartY.current;
            tickerSwipeStartY.current = null;
            if (Math.abs(dy) >= 18) {
              setBottomTickerMode((prev) => (prev === "payments" ? "social" : "payments"));
            }
          };

          return (
            <div className="relative z-10 mt-5 space-y-2.5 border-t border-border/35 pt-4">
              {/* Real Social Media Platforms (Horizontal Logo + Name scrolling, ON by default) */}
              <div
                onPointerDown={handleTickerPointerDown}
                onPointerUp={handleTickerPointerUp}
                className="relative overflow-hidden py-1 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]"
              >
                <div className="storify-footer-ticker-track flex w-max items-center gap-3">
                  {[...effectiveSocial, ...effectiveSocial].map((social, idx) => {
                    const brand = socialBrandColor(social.label);
                    const isRealHref = social.href.startsWith("http");
                    return (
                      <a
                        key={`${social.label}-${idx}`}
                        href={social.href}
                        target={isRealHref ? "_blank" : undefined}
                        rel={isRealHref ? "noopener noreferrer" : undefined}
                        onClick={isRealHref ? undefined : (e) => e.preventDefault()}
                        aria-label={social.label}
                        className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-xs font-semibold shadow-sm transition-transform active:scale-95 hover:scale-[1.03]"
                        style={{ background: brand.bg, color: brand.fg }}
                      >
                        <social.icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="whitespace-nowrap">{social.label}</span>
                      </a>
                    );
                  })}
                </div>
              </div>

              {/* Real Payment Icons (Admin images when configured, crisp real colored badges by default — horizontal scrolling) */}
              <div className="relative overflow-hidden py-1 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
                <div className="storify-footer-ticker-track flex w-max items-center gap-3 [animation-direction:reverse]">
                  {hasCustomPayments
                    ? [...paymentMedia, ...paymentMedia].map((pm, idx) => (
                        <div
                          key={`${pm.id}-${idx}`}
                          className="flex h-10 shrink-0 items-center justify-center rounded-xl border border-border/40 bg-background/80 px-3 shadow-xs"
                        >
                          <AppImage
                            src={pm.src}
                            alt={pm.alt}
                            width={110}
                            height={40}
                            className="h-7 w-auto max-w-[104px] object-contain"
                          />
                        </div>
                      ))
                    : [...defaultPaymentBadges, ...defaultPaymentBadges].map((pm, idx) => (
                        <span
                          key={`${pm.id}-${idx}`}
                          className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg px-3 text-[11px] font-bold tracking-wide shadow-xs"
                          style={{ backgroundColor: pm.bg, color: pm.fg }}
                        >
                          {pm.label}
                        </span>
                      ))}
                </div>
              </div>

              {/* Exact Full Tagline with old (6) transparency, compact fixed font size, and gentle scroll if narrow */}
              <div
                aria-hidden="true"
                className="pointer-events-none select-none overflow-hidden pt-1 text-center text-[11px] font-bold tracking-[0.12em] text-foreground/[0.16] uppercase dark:text-foreground/[0.18] sm:text-xs"
                style={{ WebkitTextSizeAdjust: "100%", textSizeAdjust: "100%" }}
              >
                <AutoMarqueeLine
                  pauseSeconds={2}
                  speedPxPerSec={26}
                  centerWhenFits
                  className="w-full"
                >
                  ALL YOUR E-COMMERCE NEEDS ● ONE PLATFORM
                </AutoMarqueeLine>
              </div>
            </div>
          );
        })()}
      </div>
    </motion.footer>
  );
}

/** Where a column seats its items along its own flow. */
const FLOW_JUSTIFY: Record<string, string> = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
  between: "space-between",
};
const ALIGN_ITEMS: Record<string, string> = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
};

/**
 * The footer for a surface that has no footer settings at all — the auth
 * pages, which pass their own columns. It is the same two rows, so the one
 * renderer above covers every case and there is no second footer to keep in
 * step with this one.
 */
function fallbackLayout(columns: FooterColumn[]) {
  return footerLayoutFromSettings({
    ...getDefaultFooterSettings(),
    linkColumns: columns.map((column, index) => ({
      id: `fallback-${index}`,
      title: column.title,
      links: column.links.map((link) => ({
        label: link.label,
        href: link.href,
        target: (link.target as "_self" | "_blank") ?? "_self",
        visible: true,
      })),
    })),
  });
}
