"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookmarkCheck,
  Check,
  Loader2,
  LocateFixed,
  MapPin,
  Plus,
} from "lucide-react";
import { toast } from "@/components/ui/toast-notification";
import { MapCanvas, type MapBase, type MapFocus, type MapHandle, type Position } from "@/components/maps/map-canvas";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAppTheme } from "@/providers/theme-provider";
import { cn } from "@/lib/utils";
import type { SavedCheckoutAddress } from "@/components/checkout/checkout-helpers";

export interface ResolvedMapAddress {
  lat: number;
  lng: number;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  fullLabel: string;
}

const FALLBACK_OSM_BASE: MapBase = {
  rasterTileUrl: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution: "© OpenStreetMap contributors",
};

// Default center (neutral world/regional fallback until GPS or pin is set)
const DEFAULT_CENTER: Position = [68.3578, 25.396];

let cachedMapBase: MapBase | null = null;

async function fetchStoreMapBase(): Promise<MapBase> {
  if (cachedMapBase) return cachedMapBase;
  try {
    const res = await fetch("/api/maps/config", { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const json = await res.json();
      const base = json?.data?.maps?.base ?? json?.data?.base;
      if (base && (typeof base.styleUrl === "string" || typeof base.rasterTileUrl === "string")) {
        cachedMapBase = base as MapBase;
        return cachedMapBase;
      }
    }
  } catch {
    // Fallback to OSM raster tiles
  }
  cachedMapBase = FALLBACK_OSM_BASE;
  return cachedMapBase;
}

/**
 * Reverse-geocodes coordinates into full structured delivery details
 * (street, city, state/province, postal/zip code, country).
 * Tries Storify's native endpoints first, then enriches missing fields via
 * Nominatim / BigDataCloud so postal codes & country always resolve reliably.
 */
export async function reverseGeocodePoint(
  lat: number,
  lng: number,
  locale = "en",
): Promise<ResolvedMapAddress> {
  let street = "";
  let city = "";
  let state = "";
  let postalCode = "";
  let country = "";
  let fullLabel = "";

  // 1. Try Storify /api/maps/reverse
  try {
    const res = await fetch(
      `/api/maps/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&locale=${encodeURIComponent(locale)}`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (res.ok) {
      const payload = await res.json();
      const place = payload?.data?.place;
      if (place && typeof place === "object") {
        if (typeof place.street === "string") street = place.street.trim();
        if (typeof place.city === "string") city = place.city.trim();
        if (typeof place.state === "string") state = place.state.trim();
        if (typeof place.postalCode === "string") postalCode = place.postalCode.trim();
        if (typeof place.country === "string") country = place.country.trim();
        if (typeof place.label === "string") fullLabel = place.label.trim();
      }
    }
  } catch {
    // Continue to fallback
  }

  // 2. Try OpenStreetMap Nominatim for complete street + zip + country if any key field is missing
  if (!street || !city || !state || !postalCode || !country) {
    try {
      const nomRes = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&addressdetails=1&accept-language=${encodeURIComponent(locale || "en")}`,
        { signal: AbortSignal.timeout(6000) },
      );
      if (nomRes.ok) {
        const nom = await nomRes.json();
        const addr = nom?.address ?? {};
        const builtStreet = [
          addr.house_number,
          addr.road || addr.pedestrian || addr.residential || addr.suburb || addr.neighbourhood,
        ]
          .filter(Boolean)
          .join(" ")
          .trim();
        if (!street && builtStreet) street = builtStreet;
        if (!city) {
          city = String(
            addr.city || addr.town || addr.village || addr.municipality || addr.county || "",
          ).trim();
        }
        if (!state) {
          state = String(addr.state || addr.region || addr.province || "").trim();
        }
        if (!postalCode) {
          postalCode = String(addr.postcode || "").trim();
        }
        if (!country) {
          country = String(addr.country || "").trim();
        }
        if (!fullLabel && typeof nom.display_name === "string") {
          fullLabel = nom.display_name.trim();
        }
      }
    } catch {
      // Continue to BigDataCloud fallback
    }
  }

  // 3. Final BigDataCloud enrichment if still missing city/state/postal/country
  if (!city || !state || !postalCode || !country) {
    try {
      const bdcRes = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&localityLanguage=${encodeURIComponent(locale || "en")}`,
        { signal: AbortSignal.timeout(6000) },
      );
      if (bdcRes.ok) {
        const bdc = await bdcRes.json();
        if (!city) city = String(bdc.city || bdc.locality || "").trim();
        if (!state) state = String(bdc.principalSubdivision || "").trim();
        if (!postalCode) postalCode = String(bdc.postcode || "").trim();
        if (!country) country = String(bdc.countryName || "").trim();
        if (!street) {
          street = [bdc.locality, bdc.city].filter(Boolean).join(", ").trim();
        }
      }
    } catch {
      // Keep what we resolved
    }
  }

  if (!street) {
    street = fullLabel || [city, state, country].filter(Boolean).join(", ") || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }
  if (!fullLabel) {
    fullLabel = [street, city, state, postalCode, country].filter(Boolean).join(", ");
  }

  return { lat, lng, street, city, state, postalCode, country, fullLabel };
}

interface CheckoutMapCanvasProps {
  pin: Position | null;
  onPinChange: (pos: Position) => void;
  focus?: MapFocus;
  loading?: boolean;
  heightClass?: string;
  hintText?: string;
  label?: string;
}

export function CheckoutMapCanvas({
  pin,
  onPinChange,
  focus,
  loading = false,
  heightClass = "h-52 sm:h-56",
  hintText = "Tap on map or drag pin to set delivery spot",
  label = "Delivery location map",
}: CheckoutMapCanvasProps) {
  const { resolvedTheme } = useAppTheme();
  const [base, setBase] = useState<MapBase>(cachedMapBase ?? FALLBACK_OSM_BASE);

  useEffect(() => {
    let active = true;
    void fetchStoreMapBase().then((resolved) => {
      if (active) setBase(resolved);
    });
    return () => {
      active = false;
    };
  }, []);

  const handles = useMemo<MapHandle[]>(() => {
    if (!pin) return [];
    return [{ id: "delivery-pin", position: pin, label: "Pin" }];
  }, [pin]);

  const handleMapClick = useCallback(
    (pos: Position) => {
      onPinChange(pos);
    },
    [onPinChange],
  );

  const handleDrag = useCallback(
    (_id: string, pos: Position) => {
      onPinChange(pos);
    },
    [onPinChange],
  );

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-2xl border border-border/60 bg-muted/30 shadow-sm",
        heightClass,
      )}
    >
      <MapCanvas
        base={base}
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        center={pin ?? DEFAULT_CENTER}
        zoom={pin ? 15 : 11}
        fit={false}
        focus={focus}
        handles={handles}
        onMapClick={handleMapClick}
        onHandleDrag={handleDrag}
        label={label}
        className="h-full w-full"
      />

      {/* Top floating guidance pill */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between gap-2">
        <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border/60 bg-background/85 px-2.5 py-1 text-[11px] font-medium text-foreground shadow-sm backdrop-blur-md">
          {loading ? (
            <>
              <Loader2 className="h-3 w-3 shrink-0 animate-spin text-muted-foreground" />
              <span className="truncate">Fetching address details...</span>
            </>
          ) : (
            <>
              <MapPin className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span className="truncate">{hintText}</span>
            </>
          )}
        </span>
      </div>
    </div>
  );
}

interface SavedAddressesMapSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locale: string;
  isAuthenticated: boolean;
  savedAddresses: SavedCheckoutAddress[];
  selectedIndex: number | null;
  onSelectSaved: (index: number) => void;
  onSaveAndApplyAddress: (resolved: ResolvedMapAddress) => Promise<void>;
}

/**
 * Saved Addresses Popup (v3.4.8):
 * 1. Top: Real-time interactive Map — user pins location -> taps Done -> taps Add Address
 *    to fetch full details (street, city, state, zip, country) & save to account.
 * 2. Middle: Save Current Location button (GPS -> pin -> fetch -> save).
 * 3. Bottom: Saved addresses list for one-tap selection.
 */
export function SavedAddressesMapSheet({
  open,
  onOpenChange,
  locale,
  isAuthenticated,
  savedAddresses,
  selectedIndex,
  onSelectSaved,
  onSaveAndApplyAddress,
}: SavedAddressesMapSheetProps) {
  const [pin, setPin] = useState<Position | null>(null);
  const [focus, setFocus] = useState<MapFocus | undefined>(undefined);
  const [resolving, setResolving] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pinDone, setPinDone] = useState(false);
  const [resolvedAddress, setResolvedAddress] = useState<ResolvedMapAddress | null>(null);

  const handlePinChange = useCallback(
    async (pos: Position) => {
      setPin(pos);
      setPinDone(false);
      setResolving(true);
      try {
        const result = await reverseGeocodePoint(pos[1], pos[0], locale);
        setResolvedAddress(result);
      } finally {
        setResolving(false);
      }
    },
    [locale],
  );

  const handleSaveCurrentLocation = useCallback(async () => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      toast.error("Location is not supported on this device.");
      return;
    }
    setLocatingGps(true);
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 60000,
        });
      });
      const pos: Position = [position.coords.longitude, position.coords.latitude];
      setPin(pos);
      setFocus({ position: pos, zoom: 16 });
      setResolving(true);
      const resolved = await reverseGeocodePoint(position.coords.latitude, position.coords.longitude, locale);
      setResolvedAddress(resolved);
      setPinDone(true);
      setResolving(false);

      setSaving(true);
      await onSaveAndApplyAddress(resolved);
      onOpenChange(false);
    } catch {
      toast.error("Could not access your current location. Please pin it on the map.");
    } finally {
      setLocatingGps(false);
      setResolving(false);
      setSaving(false);
    }
  }, [locale, onOpenChange, onSaveAndApplyAddress]);

  const handleAddPinnedAddress = useCallback(async () => {
    if (!resolvedAddress) return;
    setSaving(true);
    try {
      await onSaveAndApplyAddress(resolvedAddress);
      setPinDone(false);
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  }, [onOpenChange, onSaveAndApplyAddress, resolvedAddress]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[90dvh] w-full max-w-xl overflow-hidden rounded-t-3xl border-t border-border/60 bg-background/95 p-0 backdrop-blur-xl"
      >
        <div className="flex max-h-[90dvh] flex-col">
          <SheetHeader className="border-b border-border/50 px-5 pb-3 pt-4 text-left">
            <SheetTitle className="text-base font-bold">Saved Addresses</SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              Pin a location on the map, save your current location, or pick a saved address below.
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
            {/* 1. Top: Real-Time Interactive Map */}
            <div className="space-y-2.5">
              <CheckoutMapCanvas
                pin={pin}
                onPinChange={(pos) => void handlePinChange(pos)}
                focus={focus}
                loading={resolving}
                heightClass="h-48 sm:h-52"
                hintText={
                  pin
                    ? "Pin placed — drag to adjust or tap Done"
                    : "Tap anywhere on the map to pin your location"
                }
                label="Saved address map picker"
              />

              {/* Pin confirmation flow: Done -> Add Address with full details */}
              {pin ? (
                <div className="space-y-2.5 rounded-2xl border border-border/60 bg-muted/25 p-3">
                  {resolvedAddress ? (
                    <div className="space-y-1 text-xs">
                      <p className="font-semibold text-foreground">
                        {resolvedAddress.street}
                      </p>
                      <p className="text-muted-foreground">
                        {[
                          resolvedAddress.city,
                          resolvedAddress.state,
                          resolvedAddress.postalCode,
                          resolvedAddress.country,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Resolving full address details...
                    </p>
                  )}

                  {!pinDone ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={resolving || !resolvedAddress}
                      onClick={() => setPinDone(true)}
                      className="h-9 w-full rounded-xl font-semibold"
                    >
                      <Check className="mr-1.5 h-4 w-4" />
                      Done
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      disabled={saving || !resolvedAddress}
                      onClick={() => void handleAddPinnedAddress()}
                      className="h-9 w-full rounded-xl font-semibold"
                    >
                      {saving ? (
                        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                      ) : (
                        <Plus className="mr-1.5 h-4 w-4" />
                      )}
                      {isAuthenticated ? "Add & Save Address" : "Add This Address"}
                    </Button>
                  )}
                </div>
              ) : null}
            </div>

            {/* 2. Middle: Save Current Location button */}
            <Button
              type="button"
              variant="outline"
              disabled={locatingGps || saving}
              onClick={() => void handleSaveCurrentLocation()}
              className="h-11 w-full gap-2 rounded-2xl border-border/70 bg-background/80 text-sm font-semibold text-foreground hover:bg-muted/60"
            >
              {locatingGps ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LocateFixed className="h-4 w-4" />
              )}
              <span>{locatingGps ? "Detecting location..." : "Save Current Location"}</span>
            </Button>

            {/* 3. Bottom: Saved Addresses List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Your Saved Addresses
                </h4>
                <span className="text-[11px] text-muted-foreground">
                  {savedAddresses.length} saved
                </span>
              </div>

              {savedAddresses.length > 0 ? (
                <div className="space-y-2">
                  {savedAddresses.map((addr, idx) => {
                    const isSelected = selectedIndex === idx;
                    const nameLine = [addr.firstName, addr.lastName].filter(Boolean).join(" ").trim();
                    const detailLine = [
                      addr.street,
                      addr.apartment,
                      addr.city,
                      addr.state,
                      addr.postalCode,
                      addr.country,
                    ]
                      .filter(Boolean)
                      .join(", ");

                    return (
                      <button
                        key={`saved-addr-${idx}-${addr.street || "addr"}`}
                        type="button"
                        onClick={() => {
                          onSelectSaved(idx);
                          onOpenChange(false);
                        }}
                        className={cn(
                          "flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors",
                          isSelected
                            ? "border-foreground/50 bg-muted/50"
                            : "border-border/60 bg-background/60 hover:bg-muted/40",
                        )}
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
                            isSelected
                              ? "bg-foreground text-background"
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          {isSelected ? (
                            <BookmarkCheck className="h-4 w-4" />
                          ) : (
                            <MapPin className="h-4 w-4" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {nameLine || addr.label || "Saved address"}
                            </p>
                            {addr.isDefault ? (
                              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                Default
                              </span>
                            ) : null}
                          </div>
                          <p className="line-clamp-2 text-xs text-muted-foreground">
                            {detailLine}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-border/60 bg-muted/20 px-4 py-5 text-center text-xs text-muted-foreground">
                  {isAuthenticated
                    ? "No saved addresses yet. Pin a location above or tap Save Current Location."
                    : "Sign in to save addresses to your account, or pin a location above to use right now."}
                </div>
              )}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
