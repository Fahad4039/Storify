import {
  BadgePercent,
  Gift,
  Headphones,
  RotateCcw,
  ShieldCheck,
  Truck,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/**
 * The icon vocabulary the benefit block's `icon` select offers. Fixed list on
 * purpose: stored data carries a name from this set, never a component or
 * arbitrary import path.
 */
export const SERVICE_BENEFIT_ICONS = [
  "truck",
  "shield",
  "returns",
  "support",
  "wallet",
  "discount",
  "gift",
] as const;

/** Icon name → component; exported so the About page's values strip draws from the same set. */
export const SERVICE_BENEFIT_ICON_COMPONENTS: Record<
  (typeof SERVICE_BENEFIT_ICONS)[number],
  LucideIcon
> = {
  truck: Truck,
  shield: ShieldCheck,
  returns: RotateCcw,
  support: Headphones,
  wallet: Wallet,
  discount: BadgePercent,
  gift: Gift,
};

export interface ServiceBenefitItem {
  id: string;
  icon: string;
  title: string;
  text: string;
}

import { ServiceBenefitsRail } from "./service-benefits-rail";

/** The perks strip: horizontal one-by-one scrolling perks with vibrant colored icons. */
export function ServiceBenefits({ items }: { items: ServiceBenefitItem[] }) {
  const visible = items.filter((item) => item.title || item.text);
  if (visible.length === 0) return null;

  return (
    <section className="py-5 lg:py-8">
      <div className="container mx-auto px-4">
        <ServiceBenefitsRail items={visible} />
      </div>
    </section>
  );
}
