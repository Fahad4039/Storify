"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowUp, Check, ChevronDown, Coins, Globe, Languages, Search } from "lucide-react";
import { useTranslations } from "next-intl";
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
export const STORIFY_VERSION = "v3.4.5";

type ActivePicker = "language" | "currency" | "country" | null;

/**
 * Storify v3.4.5 Footer Single-Line Control Bar:
 * Language (own arrow + popup) · Currency (own arrow + popup) · Country (own arrow + popup)
 * · Back to Top · v3.4.5 — all on ONE compact horizontal line with 20% smaller font.
 */
export function FooterRegionBar() {
  const t = useTranslations();
  const { countryAvailability } = useAppSettings();
  const { language, languages } = useLanguage();
  const { currency, currencies, setCurrency } = useCurrency();
  const pathname = usePathname();
  const router = useRouter();

  const [activePicker, setActivePicker] = useState<ActivePicker>(null);
  const [countryQuery, setCountryQuery] = useState("");
  const [currencyQuery, setCurrencyQuery] = useState("");
  const [selectedCountryCode, setSelectedCountryCode] = useState<string>("US");

  const allowedCountries = useMemo(
    () => getAllowedCountryOptions(countryAvailability),
    [countryAvailability],
  );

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
    try {
      window.localStorage.setItem(STORAGE_KEY, code);
      window.dispatchEvent(
        new CustomEvent("storify:country-changed", { detail: { code } }),
      );
    } catch {
      // ignore
    }
    setActivePicker(null);
  };

  const handleSelectLanguage = (code: string) => {
    setActivePicker(null);
    if (code === language.code) return;
    router.push(swapLocaleInPathname(pathname, language.code, code));
  };

  const handleSelectCurrency = (code: string) => {
    setCurrency(code, { persist: true });
    setActivePicker(null);
  };

  const triggerBtnClass =
    "inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-1 text-[9.5px] sm:text-[10px] font-medium text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground active:scale-95";

  return (
    <>
      {/* Single horizontal line: Language · Currency · Country · Back to Top · v3.4.5 */}
      <div className="flex w-full items-center justify-center overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="inline-flex flex-nowrap items-center justify-center gap-1 px-1 sm:gap-2">
          {/* 1. Language (separate arrow + separate bottom popup) */}
          <button
            type="button"
            onClick={() => setActivePicker("language")}
            className={triggerBtnClass}
            aria-label="Select language"
          >
            <span>{language.name}</span>
            <ChevronDown className="h-2.5 w-2.5 shrink-0 opacity-70" />
          </button>

          <span aria-hidden="true" className="text-[9px] opacity-30">
            ·
          </span>

          {/* 2. Currency (separate arrow + separate bottom popup) */}
          <button
            type="button"
            onClick={() => {
              setCurrencyQuery("");
              setActivePicker("currency");
            }}
            className={cn(triggerBtnClass, "font-semibold text-foreground/85")}
            aria-label="Select currency"
          >
            <span>
              {currency.code} {currency.symbol}
            </span>
            <ChevronDown className="h-2.5 w-2.5 shrink-0 opacity-70" />
          </button>

          <span aria-hidden="true" className="text-[9px] opacity-30">
            ·
          </span>

          {/* 3. Country (separate arrow + separate bottom popup) */}
          <button
            type="button"
            onClick={() => {
              setCountryQuery("");
              setActivePicker("country");
            }}
            className={triggerBtnClass}
            aria-label="Select country"
          >
            <FlagIcon countryCode={activeCountry.value} size={12} />
            <span className="max-w-[78px] truncate sm:max-w-none">
              {activeCountry.label}
            </span>
            <ChevronDown className="h-2.5 w-2.5 shrink-0 opacity-70" />
          </button>

          <span aria-hidden="true" className="text-[9px] opacity-30">
            ·
          </span>

          {/* 4. Back to Top */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className={triggerBtnClass}
          >
            <ArrowUp className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
            <span>
              {t.has("footer.backToTop") ? t("footer.backToTop") : "Back to top"}
            </span>
          </button>

          <span aria-hidden="true" className="text-[9px] opacity-30">
            ·
          </span>

          {/* 5. Storify Version */}
          <span className="shrink-0 whitespace-nowrap px-1 text-[9.5px] font-semibold tracking-wide text-muted-foreground/75 sm:text-[10px]">
            {STORIFY_VERSION}
          </span>
        </div>
      </div>

      {/* Separate Bottom Popup 1: Language */}
      <Sheet
        open={activePicker === "language"}
        onOpenChange={(open) => setActivePicker(open ? "language" : null)}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="flex max-h-[70dvh] flex-col gap-0 p-0 sm:max-w-lg"
        >
          <SheetHeader className="shrink-0 flex-row items-center justify-center border-b border-border/40 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Languages className="h-4 w-4 text-muted-foreground" />
              <SheetTitle className="text-base font-semibold">
                Select Language
              </SheetTitle>
            </div>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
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
                        : "border-transparent text-foreground/85 hover:bg-muted/60",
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

      {/* Separate Bottom Popup 2: Currency */}
      <Sheet
        open={activePicker === "currency"}
        onOpenChange={(open) => setActivePicker(open ? "currency" : null)}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="flex max-h-[75dvh] flex-col gap-0 p-0 sm:max-w-lg"
        >
          <SheetHeader className="shrink-0 flex-row items-center justify-center border-b border-border/40 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Coins className="h-4 w-4 text-muted-foreground" />
              <SheetTitle className="text-base font-semibold">
                Select Currency
              </SheetTitle>
            </div>
          </SheetHeader>
          <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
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
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              {filteredCurrencies.map((curr) => {
                const isSelected = curr.code === currency.code;
                return (
                  <button
                    key={curr.code}
                    type="button"
                    onClick={() => handleSelectCurrency(curr.code)}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-colors",
                      isSelected
                        ? "border-primary bg-primary/10 font-semibold text-foreground"
                        : "border-transparent text-foreground/85 hover:bg-muted/60",
                    )}
                  >
                    <span className="min-w-0 truncate">{curr.name}</span>
                    <span className="flex shrink-0 items-center gap-1.5 text-xs font-semibold">
                      <span>
                        {curr.code} {curr.symbol}
                      </span>
                      {isSelected ? (
                        <Check className="h-3.5 w-3.5 text-primary" />
                      ) : null}
                    </span>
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

      {/* Separate Bottom Popup 3: Country */}
      <Sheet
        open={activePicker === "country"}
        onOpenChange={(open) => setActivePicker(open ? "country" : null)}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="flex max-h-[75dvh] flex-col gap-0 p-0 sm:max-w-lg"
        >
          <SheetHeader className="shrink-0 flex-row items-center justify-center border-b border-border/40 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-muted-foreground" />
              <SheetTitle className="text-base font-semibold">
                Select Country / Region
              </SheetTitle>
            </div>
          </SheetHeader>
          <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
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
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              {filteredCountries.map((country) => {
                const isSelected = country.value === activeCountry.value;
                return (
                  <button
                    key={country.value}
                    type="button"
                    onClick={() => handleSelectCountry(country.value)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-sm transition-colors",
                      isSelected
                        ? "border-primary bg-primary/10 font-semibold text-foreground"
                        : "border-transparent text-foreground/85 hover:bg-muted/60",
                    )}
                  >
                    <FlagIcon countryCode={country.value} size={18} />
                    <span className="min-w-0 flex-1 truncate">
                      {country.label}
                    </span>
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
