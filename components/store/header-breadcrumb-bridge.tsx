"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { AmbientColorPalette } from "@/lib/theme/image-ambient-color";

export interface HeaderBreadcrumbItem {
  label: string;
  href?: string;
  logoUrl?: string;
}

export interface HeaderProductContext {
  categoryName?: string;
  categorySlug?: string;
  categoryLogo?: string;
  brandName?: string;
  brandSlug?: string;
  brandLogo?: string;
  vendorName?: string;
  vendorSlug?: string;
  vendorLogo?: string;
}

interface HeaderBridgeSnapshot {
  trail: HeaderBreadcrumbItem[] | null;
  productContext: HeaderProductContext | null;
  ambientColor: AmbientColorPalette | null;
  overlayTitle: string | null;
}

type Listener = () => void;

let snapshot: HeaderBridgeSnapshot = {
  trail: null,
  productContext: null,
  ambientColor: null,
  overlayTitle: null,
};

const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): HeaderBridgeSnapshot {
  return snapshot;
}

const SERVER_SNAPSHOT: HeaderBridgeSnapshot = {
  trail: null,
  productContext: null,
  ambientColor: null,
  overlayTitle: null,
};

function getServerSnapshot(): HeaderBridgeSnapshot {
  return SERVER_SNAPSHOT;
}

export function setHeaderBreadcrumbTrail(trail: HeaderBreadcrumbItem[] | null) {
  snapshot = { ...snapshot, trail };
  emit();
}

export function setHeaderProductContext(context: HeaderProductContext | null) {
  snapshot = { ...snapshot, productContext: context };
  emit();
}

export function setHeaderAmbientColor(color: AmbientColorPalette | null) {
  snapshot = { ...snapshot, ambientColor: color };
  emit();
}

export function setHeaderOverlayTitle(title: string | null) {
  snapshot = { ...snapshot, overlayTitle: title };
  emit();
}

export function useHeaderBreadcrumb(): HeaderBreadcrumbItem[] | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot).trail;
}

export function useHeaderProductContext(): HeaderProductContext | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
    .productContext;
}

export function useHeaderAmbientColor(): AmbientColorPalette | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
    .ambientColor;
}

export function useHeaderOverlayTitle(): string | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
    .overlayTitle;
}

/**
 * Mounted inside StoreBreadcrumb & ProductDetails so every storefront page
 * automatically hands its translated trail and optional product context
 * (Category logo, Brand logo, Vendor/Store logo) to the mobile floating header.
 */
export function HeaderBreadcrumbSync({
  trail,
  productContext,
}: {
  trail: HeaderBreadcrumbItem[];
  productContext?: HeaderProductContext | null;
}) {
  const serializedTrail = JSON.stringify(trail);
  const serializedProduct = JSON.stringify(productContext ?? null);

  useEffect(() => {
    setHeaderBreadcrumbTrail(trail);
    return () => {
      setHeaderBreadcrumbTrail(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serializedTrail]);

  useEffect(() => {
    if (productContext === undefined) return;
    setHeaderProductContext(productContext);
    return () => {
      setHeaderProductContext(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serializedProduct]);

  return null;
}

/**
 * Clean fallback page-name generator for sub-pages that do not mount
 * StoreBreadcrumb (e.g. /accessibility, /cart, /become-vendor).
 * Never prepends "Home" — only emits specific page segments.
 */
export function deriveFallbackBreadcrumbs(
  pathname: string | null | undefined,
  locale: string,
): HeaderBreadcrumbItem[] {
  const clean = (pathname || "/").split("?")[0]?.split("#")[0] ?? "/";
  const rawSegments = clean.split("/").filter(Boolean);

  // Strip leading locale segment if present
  const segments =
    rawSegments[0] && rawSegments[0].toLowerCase() === locale.toLowerCase()
      ? rawSegments.slice(1)
      : rawSegments;

  if (segments.length === 0) return [];

  const items: HeaderBreadcrumbItem[] = [];
  let acc = `/${locale}`;

  segments.forEach((seg, idx) => {
    acc += `/${seg}`;
    const decoded = (() => {
      try {
        return decodeURIComponent(seg);
      } catch {
        return seg;
      }
    })();
    const label = decoded
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (ch) => ch.toUpperCase());

    items.push({
      label,
      href: idx < segments.length - 1 ? acc : undefined,
    });
  });

  return items;
}
