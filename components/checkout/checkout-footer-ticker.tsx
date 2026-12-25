"use client";

import { useMemo } from "react";
import {
  Facebook,
  Instagram,
  Linkedin,
  Twitter,
  Youtube,
} from "lucide-react";
import { useAppSettings } from "@/providers/app-settings-provider";
import {
  FooterPaymentSocialTicker,
  type FooterSocialTickerItem,
} from "@/components/layout/store-footer/footer-payment-social-ticker";

/**
 * Client-side Checkout footer strip: renders the rotating Payment & Social
 * icons line followed by the Ecommerce tagline at the very bottom.
 */
export function CheckoutFooterTicker() {
  const { socialLinks } = useAppSettings();

  const socialItems = useMemo<FooterSocialTickerItem[]>(() => {
    const raw: Array<{
      label: string;
      href?: string;
      icon: FooterSocialTickerItem["icon"];
    }> = [
      { label: "Facebook", href: socialLinks?.facebookUrl, icon: Facebook },
      { label: "Instagram", href: socialLinks?.instagramUrl, icon: Instagram },
      { label: "Twitter", href: socialLinks?.twitterUrl, icon: Twitter },
      { label: "YouTube", href: socialLinks?.youtubeUrl, icon: Youtube },
      { label: "LinkedIn", href: socialLinks?.linkedinUrl, icon: Linkedin },
    ];
    const configured = raw.filter(
      (item): item is FooterSocialTickerItem => Boolean(item.href && item.href.trim()),
    );
    if (configured.length > 0) return configured;
    // Always keep social icons available for the alternating ticker even before URLs are filled
    return [
      { label: "Facebook", href: "https://facebook.com", icon: Facebook },
      { label: "Instagram", href: "https://instagram.com", icon: Instagram },
      { label: "Twitter", href: "https://x.com", icon: Twitter },
      { label: "YouTube", href: "https://youtube.com", icon: Youtube },
      { label: "LinkedIn", href: "https://linkedin.com", icon: Linkedin },
    ];
  }, [socialLinks]);

  return (
    <div className="mt-3 flex w-full max-w-2xl flex-col items-center gap-3 overflow-hidden">
      <div className="w-full min-w-0 overflow-hidden">
        <FooterPaymentSocialTicker socialItems={socialItems} />
      </div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground/85 sm:text-xs">
        ALL YOUR E-COMMERCE NEEDS <span aria-hidden="true" className="mx-1 text-primary">●</span> ONE PLATFORM
      </p>
    </div>
  );
}
