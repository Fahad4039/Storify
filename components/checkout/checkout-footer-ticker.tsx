"use client";

import { Facebook, Instagram, Linkedin, Twitter, Youtube } from "lucide-react";
import { FooterPaymentSocialTicker } from "@/components/layout/store-footer/footer-payment-social-ticker";
import { AutoMarqueeLine } from "@/components/products/auto-marquee-line";

export function CheckoutFooterTicker({
  socialLinks,
}: {
  socialLinks?: {
    facebookUrl?: string;
    instagramUrl?: string;
    youtubeUrl?: string;
    twitterUrl?: string;
    linkedinUrl?: string;
  };
}) {
  const socialItems = [
    { label: "Facebook", href: socialLinks?.facebookUrl || "#facebook", icon: Facebook },
    { label: "Instagram", href: socialLinks?.instagramUrl || "#instagram", icon: Instagram },
    { label: "YouTube", href: socialLinks?.youtubeUrl || "#youtube", icon: Youtube },
    { label: "X", href: socialLinks?.twitterUrl || "#x", icon: Twitter },
    { label: "LinkedIn", href: socialLinks?.linkedinUrl || "#linkedin", icon: Linkedin },
  ];

  return (
    <div className="mt-3 w-full max-w-4xl space-y-2">
      {/* Payment Icons -> Social Media continuous horizontal loop */}
      <FooterPaymentSocialTicker socialItems={socialItems} size={24} />

      {/* Ecommerce tagline at the very bottom */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none overflow-hidden pt-0.5 text-center text-[7px] font-bold tracking-[0.14em] text-foreground/[0.24] uppercase dark:text-foreground/[0.26] sm:text-[8px]"
        style={{ WebkitTextSizeAdjust: "100%", textSizeAdjust: "100%" }}
      >
        <AutoMarqueeLine
          pauseSeconds={2}
          speedPxPerSec={24}
          centerWhenFits
          className="w-full"
        >
          ALL YOUR E-COMMERCE NEEDS ● ONE PLATFORM
        </AutoMarqueeLine>
      </div>
    </div>
  );
}
