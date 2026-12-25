"use client";

import { useLocale } from "next-intl";
import { useAppSettings } from "@/providers/app-settings-provider";
import { defaultLocale, localeConfig, locales } from "@/config/i18n.config";

interface Language {
  code: string;
  name: string;
  nativeName: string;
  direction: "ltr" | "rtl";
  flag: string;
  /** ISO 3166-1 alpha-2 country code, used to render a real flag image. */
  countryCode: string;
}

const LANGUAGES: Language[] = locales.map((code) => {
  const config = localeConfig[code];
  return {
    code,
    name: config.name,
    nativeName: config.nativeName,
    direction: config.direction,
    flag: config.flag,
    countryCode: config.countryCode,
  };
});

const LANGUAGE_BY_CODE = new Map(LANGUAGES.map((lang) => [lang.code, lang]));

const FALLBACK_LANGUAGE =
  LANGUAGE_BY_CODE.get(defaultLocale) ?? LANGUAGES[0];

function resolveLanguage(code: string | undefined): Language {
  return (
    LANGUAGE_BY_CODE.get(String(code || "").toLowerCase()) ?? FALLBACK_LANGUAGE
  );
}

/**
 * Hook to access the active language and the admin-enabled selectable language list.
 * Strictly returns only languages enabled in admin settings when configured.
 */
export function useLanguage() {
  const locale = useLocale();
  const { supportedLanguages } = useAppSettings();

  const language = resolveLanguage(locale);

  const supported = new Set(
    (supportedLanguages ?? []).map((code) => String(code).toLowerCase()),
  );

  let languages: Language[];
  if (supported.size > 0) {
    const enabledOnly = LANGUAGES.filter((lang) => supported.has(lang.code));
    languages = enabledOnly.length > 0 ? enabledOnly : [language];
  } else {
    languages = LANGUAGES;
  }

  return {
    language,
    languages,
    isRTL: language.direction === "rtl",
  };
}

export function swapLocaleInPathname(
  pathname: string,
  currentLocale: string,
  nextLocale: string,
): string {
  if (pathname === `/${currentLocale}`) return `/${nextLocale}`;
  if (pathname.startsWith(`/${currentLocale}/`)) {
    return `/${nextLocale}${pathname.slice(currentLocale.length + 1)}`;
  }
  return `/${nextLocale}${pathname.startsWith("/") ? pathname : `/${pathname}`}`;
}
