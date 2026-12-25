"use client";

import { useEffect, useState } from "react";
import { useAppSettings } from "@/providers/app-settings-provider";
import {
  readSavedUserCurrency,
  useCurrencyStore,
} from "@/providers/currency-provider";

function normalizeCurrencyCode(code: string | undefined) {
  return String(code || "USD").toUpperCase();
}

function applyCurrency(code: string) {
  const store = useCurrencyStore.getState();
  if (store.currency.code !== code) {
    store.setCurrency(code);
  }
}

/**
 * Currency Applier
 *
 * Applies the user's selected currency (if saved in localStorage) or falls
 * back to the admin-configured default currency across the entire site.
 */
export function CurrencyApplier() {
  const { defaultCurrency, isLoading } = useAppSettings();

  useState(() => {
    if (!isLoading) {
      applyCurrency(normalizeCurrencyCode(defaultCurrency));
    }
    return null;
  });

  useEffect(() => {
    if (isLoading) return;
    const saved = readSavedUserCurrency();
    applyCurrency(saved || normalizeCurrencyCode(defaultCurrency));
  }, [defaultCurrency, isLoading]);

  return null;
}
