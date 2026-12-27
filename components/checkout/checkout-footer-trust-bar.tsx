"use client";

import { Facebook, Instagram, Linkedin, Youtube } from "lucide-react";
import { PaymentIconsRow } from "@/components/layout/store-footer/footer-payment-social-ticker";
import { useAppSettings } from "@/providers/app-settings-provider";

function XBrandIcon({
  className,
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      style={style}
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

/**
 * Checkout footer trust strip shown directly below "100% protected checkout":
 * - Same merchant-friendly transparent payment icons row as StoreFooter
 * - Same social media icons row as StoreFooter
 */
export function CheckoutFooterTrustBar() {
  const { socialLinks } = useAppSettings();

  const configured = [
    {
      label: "Facebook",
      href: socialLinks.facebookUrl,
      icon: Facebook,
      color: "#1877F2",
    },
    {
      label: "Instagram",
      href: socialLinks.instagramUrl,
      icon: Instagram,
      color: "#E1306C",
    },
    {
      label: "YouTube",
      href: socialLinks.youtubeUrl,
      icon: Youtube,
      color: "#FF0000",
    },
    {
      label: "X",
      href: socialLinks.twitterUrl,
      icon: XBrandIcon,
      color: "currentColor",
    },
    {
      label: "LinkedIn",
      href: socialLinks.linkedinUrl,
      icon: Linkedin,
      color: "#0A66C2",
    },
  ];

  const activeSocials = configured.filter(
    (item) => typeof item.href === "string" && item.href.trim().length > 0,
  );
  const effectiveSocials =
    activeSocials.length > 0
      ? activeSocials
      : configured.map((item) => ({
          ...item,
          href: `#${item.label.toLowerCase()}`,
        }));

  return (
    <div className="flex w-full max-w-xl flex-col items-center gap-3 pt-1">
      <div className="w-full min-w-0 max-w-full overflow-hidden">
        <PaymentIconsRow size={22} />
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {effectiveSocials.map((social) => {
          const Icon = social.icon;
          const isExternal = social.href.startsWith("http");
          return (
            <a
              key={social.label}
              href={social.href}
              target={isExternal ? "_blank" : undefined}
              rel={isExternal ? "noopener noreferrer" : undefined}
              onClick={isExternal ? undefined : (e) => e.preventDefault()}
              aria-label={social.label}
              title={social.label}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-transparent text-foreground/80 transition-transform hover:scale-110 hover:text-foreground active:scale-95"
            >
              <Icon className="h-4 w-4 shrink-0" style={{ color: social.color }} />
            </a>
          );
        })}
      </div>
    </div>
  );
}
