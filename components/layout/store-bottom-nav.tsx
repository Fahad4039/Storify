"use client";

import type {
  DemoCredential,
  OAuthEnabled,
} from "@/components/auth/login-form";
import { type Locale } from "@/config/i18n.config";
import type { BottomBarSettings } from "@/lib/site-config/bottom-bar-config";
import { StoreFloatingNav } from "@/components/layout/unified-floating-nav";

interface StoreBottomNavProps {
  locale: Locale;
  oauthEnabled: OAuthEnabled;
  demoCredentials: DemoCredential[];
  emailVerificationRequired: boolean;
  bottomBarSettings?: BottomBarSettings;
}

/**
 * Replaces the legacy full-width bottom bar with the unified centered floating
 * MENU | Profile pill navigation (Storify 1.0.3).
 */
export function StoreBottomNav({ locale }: StoreBottomNavProps) {
  return <StoreFloatingNav locale={locale} />;
}
