"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowUp,
  Check,
  ChevronDown,
  Coins,
  Globe,
  Languages,
  Search,
} from "lucide-react";
import { FlagIcon } from "@/components/ui/flag-icon";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAppSettings } from "@/providers/app-settings-provider";
import { useCurrency } from "@/providers/currency-provider";
import {
  swapLocaleInPathname,
  useLanguage,
} from "@/providers/language-provider";
import { usePathname, useRouter } from "@/hooks/use-locale-navigation";
import { getAllowedCountryOptions } from "@/lib/intl/country-availability";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "storify_footer_country_code";

export const APP_VERSION_LABEL = "v3.4.4";

export function FooterRegionBar({
  backToTopLabel = "Back to top",
}: {
  backToTopLabel?: string;
}) {
  const { countryAvailability } = useAppSettings();
  const { language, languages } = useLanguage();
  const { currency, currencies, setCurrency } = useCurrency();
  const pathname = usePathname();
  const router = useRouter();

  const [languageOpen, setLanguageOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [countryOpen, setCountryOpen] = useState(false);

  const [countryQuery, setCountryQuery] = useState("");
  const [currencyQuery, setCurrencyQuery] = useState("");
  const [selectedCountryCode, setSelectedCountryCode] = useState<string>("US");

  const allowedCountries = useMemo(
    () => getAllowedCountryOptions(countryAvailability),
    [countryAvailability],
  );

  // Restore saved country (or fall back to United States if allowed, else first admin-configured country)
  useEffect(() => {
    if (allowedCountries.length === 0) return;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)?.trim().toUpperCase();
      if (saved && allowedCountries.some((c) => c.value === saved)) {
        setSelectedCountryCode(saved);
        return;
      }
    } catch {
      // ignore storage errors
    }
    const us = allowedCountries.find((c) => c.value === "US");
    setSelectedCountryCode((us ?? allowedCountries[0]).value);
  }, [allowedCountries]);

  const activeCountry = useMemo(() => {
    const found = allowedCountries.find((c) => c.value === selectedCountryCode);
    if (found) return found;
    return (
      allowedCountries.find((c) => c.value === "US") ??
      allowedCountries[0] ?? { value: "US", label: "United States" }
    );
  }, [allowedCountries, selectedCountryCode]);

  const filteredCountries = useMemo(() => {
    const q = countryQuery.trim().toLowerCase();
    if (!q) return allowedCountries;
    return allowedCountries.filter(
      (c) =>
        c.label.toLowerCase().includes(q) || c.value.toLowerCase().includes(q),
    );
  }, [allowedCountries, countryQuery]);

  const filteredCurrencies = useMemo(() => {
    const q = currencyQuery.trim().toLowerCase();
    if (!q) return currencies;
    return currencies.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q),
    );
  }, [currencies, currencyQuery]);

  const handleSelectCountry = (code: string) => {
    setSelectedCountryCode(code);
    setCountryOpen(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, code);
      window.dispatchEvent(
        new CustomEvent("storify:country-changed", { detail: { code } }),
      );
    } catch {
      // ignore
    }
  };

  const handleSelectLanguage = (code: string) => {
    setLanguageOpen(false);
    if (code === language.code) return;
    router.push(swapLocaleInPathname(pathname, language.code, code));
  };

  const handleSelectCurrency = (code: string) => {
    setCurrency(code, { persist: true });
    setCurrencyOpen(false);
  };

  const pillBtnClass =
    "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-[9.5px] font-medium text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground active:scale-95 sm:text-[10px]";

  return (
    <>
      {/* Single compact horizontal footer utility bar: Language, Currency, Country (each with its own arrow & popup), Back to top, v3.4.4 */}
      <div className="w-full overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="mx-auto flex w-max items-center justify-center gap-1 whitespace-nowrap px-1 py-0.5 text-[9.5px] text-muted-foreground sm:gap-1.5 sm:text-[10px]">
          {/* Language (separate arrow + separate popup) */}
          <button
            type="button"
            onClick={() => setLanguageOpen(true)}
            className={pillBtnClass}
            aria-label="Select language"
          >
            <span className="whitespace-nowrap">{language.name}</span>
            <ChevronDown className="h-2.5 w-2.5 shrink-0 opacity-70" aria-hidden="true" />
          </button>

          <span aria-hidden="true" className="opacity-30">
            ·
          </span>

          {/* Currency (separate arrow + separate popup) */}
          <button
            type="button"
            onClick={() => {
              setCurrencyQuery("");
              setCurrencyOpen(true);
            }}
            className={pillBtnClass}
            aria-label="Select currency"
          >
            <span className="whitespace-nowrap font-semibold text-foreground/85">
              {currency.code} {currency.symbol}
            </span>
            <ChevronDown className="h-2.5 w-2.5 shrink-0 opacity-70" aria-hidden="true" />
          </button>

          <span aria-hidden="true" className="opacity-30">
            ·
          </span>

          {/* Country (separate arrow + separate popup) */}
          <button
            type="button"
            onClick={() => {
              setCountryQuery("");
              setCountryOpen(true);
            }}
            className={pillBtnClass}
            aria-label="Select country"
          >
            <FlagIcon countryCode={activeCountry.value} size={12} />
            <span className="max-w-[92px] truncate sm:max-w-[140px]">
              {activeCountry.label}
            </span>
            <ChevronDown className="h-2.5 w-2.5 shrink-0 opacity-70" aria-hidden="true" />
          </button>

          <span aria-hidden="true" className="opacity-30">
            ·
          </span>

          {/* Back to Top */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className={pillBtnClass}
            aria-label={backToTopLabel}
          >
            <ArrowUp className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
            <span>{backToTopLabel}</span>
          </button>

          <span aria-hidden="true" className="opacity-30">
            ·
          </span>

          {/* Version */}
          <span className="shrink-0 select-none px-1 text-[9.5px] font-semibold tracking-wide text-muted-foreground/80 sm:text-[10px]">
            {APP_VERSION_LABEL}
          </span>
        </div>
      </div>

      {/* 1. Separate Language Bottom Popup */}
      <Sheet open={languageOpen} onOpenChange={setLanguageOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="flex max-h-[70dvh] flex-col gap-0 rounded-t-3xl border-0 p-0 sm:mx-auto sm:max-w-md"
        >
          <SheetHeader className="shrink-0 flex-row items-center justify-center border-b border-border/40 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Languages className="h-4 w-4 text-muted-foreground" />
              <SheetTitle className="text-base font-semibold">Language</SheetTitle>
            </div>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {languages.map((lang) => {
                const isSelected = lang.code === language.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => handleSelectLanguage(lang.code)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors",
                      isSelected
                        ? "border-primary bg-primary/10 font-semibold text-foreground"
                        : "border-transparent hover:bg-muted/60 text-foreground/85",
                    )}
                  >
                    <FlagIcon countryCode={lang.countryCode} size={18} />
                    <span className="min-w-0 flex-1 truncate">{lang.name}</span>
                    {isSelected ? (
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* 2. Separate Currency Bottom Popup */}
      <Sheet open={currencyOpen} onOpenChange={setCurrencyOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="flex max-h-[75dvh] flex-col gap-0 rounded-t-3xl border-0 p-0 sm:mx-auto sm:max-w-md"
        >
          <SheetHeader className="shrink-0 flex-row items-center justify-center border-b border-border/40 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Coins className="h-4 w-4 text-muted-foreground" />
              <SheetTitle className="text-base font-semibold">Currency</SheetTitle>
            </div>
          </SheetHeader>
          <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            {currencies.length > 8 ? (
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={currencyQuery}
                  onChange={(e) => setCurrencyQuery(e.target.value)}
                  placeholder="Search currency..."
                  className="h-9 w-full rounded-xl border border-border/70 bg-background pl-8 pr-3 text-sm outline-none focus:border-primary"
                />
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {filteredCurrencies.map((item) => {
                const isSelected = item.code === currency.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => handleSelectCurrency(item.code)}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors",
                      isSelected
                        ? "border-primary bg-primary/10 font-semibold text-foreground"
                        : "border-transparent hover:bg-muted/60 text-foreground/85",
                    )}
                  >
                    <span className="min-w-0 truncate">
                      <span className="font-semibold">{item.code}</span>{" "}
                      <span className="text-muted-foreground">({item.symbol})</span>
                      {item.name ? (
                        <span className="ml-1.5 text-xs text-muted-foreground">
                          {item.name}
                        </span>
                      ) : null}
                    </span>
                    {isSelected ? (
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                    ) : null}
                  </button>
                );
              })}
              {filteredCurrencies.length === 0 ? (
                <p className="col-span-full py-4 text-center text-xs text-muted-foreground">
                  No matching currencies found.
                </p>
              ) : null}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* 3. Separate Country Bottom Popup */}
      <Sheet open={countryOpen} onOpenChange={setCountryOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="flex max-h-[75dvh] flex-col gap-0 rounded-t-3xl border-0 p-0 sm:mx-auto sm:max-w-md"
        >
          <SheetHeader className="shrink-0 flex-row items-center justify-center border-b border-border/40 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-muted-foreground" />
              <SheetTitle className="text-base font-semibold">Country / Region</SheetTitle>
            </div>
          </SheetHeader>
          <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            {allowedCountries.length > 8 ? (
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={countryQuery}
                  onChange={(e) => setCountryQuery(e.target.value)}
                  placeholder="Search country..."
                  className="h-9 w-full rounded-xl border border-border/70 bg-background pl-8 pr-3 text-sm outline-none focus:border-primary"
                />
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {filteredCountries.map((country) => {
                const isSelected = country.value === activeCountry.value;
                return (
                  <button
                    key={country.value}
                    type="button"
                    onClick={() => handleSelectCountry(country.value)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors",
                      isSelected
                        ? "border-primary bg-primary/10 font-semibold text-foreground"
                        : "border-transparent hover:bg-muted/60 text-foreground/85",
                    )}
                  >
                    <FlagIcon countryCode={country.value} size={18} />
                    <span className="min-w-0 flex-1 truncate">{country.label}</span>
                    {isSelected ? (
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                    ) : null}
                  </button>
                );
              })}
              {filteredCountries.length === 0 ? (
                <p className="col-span-full py-4 text-center text-xs text-muted-foreground">
                  No matching countries found.
                </p>
              ) : null}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
