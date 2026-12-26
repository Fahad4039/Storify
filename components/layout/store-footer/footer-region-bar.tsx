"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, Globe, Search } from "lucide-react";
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

type RegionPopupKind = "country" | "language" | "currency" | null;

export function FooterRegionBar() {
  const { countryAvailability } = useAppSettings();
  const { language, languages } = useLanguage();
  const { currency, currencies, setCurrency } = useCurrency();
  const pathname = usePathname();
  const router = useRouter();

  const [activePopup, setActivePopup] = useState<RegionPopupKind>(null);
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
    try {
      window.localStorage.setItem(STORAGE_KEY, code);
      window.dispatchEvent(
        new CustomEvent("storify:country-changed", { detail: { code } }),
      );
    } catch {
      // ignore
    }
    setActivePopup(null);
  };

  const handleSelectLanguage = (code: string) => {
    setActivePopup(null);
    if (code === language.code) return;
    router.push(swapLocaleInPathname(pathname, language.code, code));
  };

  const handleSelectCurrency = (code: string) => {
    setCurrency(code, { persist: true });
    setActivePopup(null);
  };

  return (
    <>
      {/* Same visual pill as before; each segment opens its own dedicated popup, single ChevronDown at the end */}
      <div className="flex items-center justify-center">
        <div
          className="inline-flex max-w-full items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-foreground/5"
          role="group"
          aria-label="Country, language and currency"
        >
          <button
            type="button"
            onClick={() => {
              setCountryQuery("");
              setActivePopup("country");
            }}
            className="inline-flex min-w-0 cursor-pointer items-center gap-2 transition-colors hover:text-foreground active:scale-[0.98]"
            aria-label="Select country"
          >
            <FlagIcon countryCode={activeCountry.value} size={16} />
            <span className="truncate">{activeCountry.label}</span>
          </button>

          <span aria-hidden="true" className="opacity-40">
            ·
          </span>

          <button
            type="button"
            onClick={() => setActivePopup("language")}
            className="cursor-pointer whitespace-nowrap transition-colors hover:text-foreground active:scale-[0.98]"
            aria-label="Select language"
          >
            {language.name}
          </button>

          <span aria-hidden="true" className="opacity-40">
            ·
          </span>

          <button
            type="button"
            onClick={() => {
              setCurrencyQuery("");
              setActivePopup("currency");
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap font-semibold text-foreground/85 transition-colors hover:text-foreground active:scale-[0.98]"
            aria-label="Select currency"
          >
            <span>
              {currency.code} {currency.symbol}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
          </button>
        </div>
      </div>

      {/* Dedicated Country / Region Popup */}
      <Sheet
        open={activePopup === "country"}
        onOpenChange={(isOpen) => {
          if (!isOpen) setActivePopup(null);
        }}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="flex max-h-[82dvh] flex-col gap-0 p-0 sm:max-w-lg"
        >
          <SheetHeader className="shrink-0 flex-row items-center justify-center border-b border-border/40 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-muted-foreground" />
              <SheetTitle className="text-base font-semibold">
                Country / Region
              </SheetTitle>
            </div>
          </SheetHeader>

          <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Select Country
              </h3>
              <span className="text-[11px] text-muted-foreground">
                {allowedCountries.length}{" "}
                {allowedCountries.length === 1 ? "country" : "countries"}
              </span>
            </div>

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

            <div className="grid max-h-[52dvh] grid-cols-1 gap-1 overflow-y-auto pr-1 sm:grid-cols-2">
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
                        ? "border-primary bg-primary/8 font-semibold text-foreground"
                        : "border-transparent hover:bg-muted/60 text-foreground/85",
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
                <p className="col-span-full py-3 text-center text-xs text-muted-foreground">
                  No matching countries found.
                </p>
              ) : null}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Dedicated Language Popup */}
      <Sheet
        open={activePopup === "language"}
        onOpenChange={(isOpen) => {
          if (!isOpen) setActivePopup(null);
        }}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="flex max-h-[82dvh] flex-col gap-0 p-0 sm:max-w-lg"
        >
          <SheetHeader className="shrink-0 flex-row items-center justify-center border-b border-border/40 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-muted-foreground" />
              <SheetTitle className="text-base font-semibold">
                Language
              </SheetTitle>
            </div>
          </SheetHeader>

          <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            {languages.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {languages.map((lang) => {
                  const isSelected = lang.code === language.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => handleSelectLanguage(lang.code)}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                        isSelected
                          ? "border-primary bg-primary/10 font-semibold text-foreground"
                          : "border-border/70 text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                      )}
                    >
                      <FlagIcon countryCode={lang.countryCode} size={15} />
                      <span>{lang.name}</span>
                      {isSelected ? (
                        <Check className="h-3.5 w-3.5 text-primary" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="py-3 text-center text-xs text-muted-foreground">
                No additional languages available.
              </p>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Dedicated Currency Popup */}
      <Sheet
        open={activePopup === "currency"}
        onOpenChange={(isOpen) => {
          if (!isOpen) setActivePopup(null);
        }}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="flex max-h-[82dvh] flex-col gap-0 p-0 sm:max-w-lg"
        >
          <SheetHeader className="shrink-0 flex-row items-center justify-center border-b border-border/40 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-muted-foreground" />
              <SheetTitle className="text-base font-semibold">
                Currency
              </SheetTitle>
            </div>
          </SheetHeader>

          <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Select Currency
              </h3>
              <span className="text-[11px] font-medium text-foreground/80">
                {currency.code} {currency.symbol}
              </span>
            </div>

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

            <div className="grid max-h-[52dvh] grid-cols-1 gap-1 overflow-y-auto pr-1 sm:grid-cols-2">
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
                        ? "border-primary bg-primary/8 font-semibold text-foreground"
                        : "border-transparent hover:bg-muted/60 text-foreground/85",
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
                <p className="col-span-full py-3 text-center text-xs text-muted-foreground">
                  No matching currencies found.
                </p>
              ) : null}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
