"use client";

import { useMemo } from "react";
import { create } from "zustand";
import { formatCurrency } from "@/lib/intl/money";
import { CURRENCIES, resolveCurrency, type Currency } from "@/lib/intl/currencies";

export const USER_CURRENCY_STORAGE_KEY = "storify_user_currency_code";

export function readSavedUserCurrency(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_CURRENCY_STORAGE_KEY);
    const cleaned = raw?.trim().toUpperCase();
    return cleaned || null;
  } catch {
    return null;
  }
}

interface SetCurrencyOptions {
  persist?: boolean;
}

interface CurrencyState {
  currency: Currency;
  setCurrency: (code: string, options?: SetCurrencyOptions) => void;
  formatPrice: (price: number) => string;
}

export const useCurrencyStore = create<CurrencyState>()((set, get) => ({
  currency: CURRENCIES[0],

  setCurrency: (code: string, options?: SetCurrencyOptions) => {
    const currency = resolveCurrency(code);
    if (options?.persist && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(USER_CURRENCY_STORAGE_KEY, currency.code);
        window.dispatchEvent(
          new CustomEvent("storify:currency-changed", {
            detail: { code: currency.code },
          }),
        );
      } catch {
        // ignore storage errors
      }
    }
    set((state) =>
      state.currency.code === currency.code ? state : { currency },
    );
  },

  formatPrice: (price: number) => {
    const { currency } = get();
    return formatCurrency(price, currency.code, currency.locale);
  },
}));

export function useCurrency() {
  const { currency, setCurrency, formatPrice } = useCurrencyStore();

  return {
    currency,
    currencies: CURRENCIES,
    setCurrency,
    formatPrice,
  };
}

export function useCurrencyFormatter(currencyCode?: string | null) {
  const { formatPrice } = useCurrency();

  return useMemo(() => {
    const normalized = String(currencyCode || "").toUpperCase();
    if (!normalized) return formatPrice;

    const currency = resolveCurrency(normalized);
    return (price: number) =>
      formatCurrency(price, currency.code, currency.locale);
  }, [currencyCode, formatPrice]);
}
