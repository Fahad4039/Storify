"use client";

import { useState, useCallback, useMemo } from "react";
import {
  CheckCircle2,
  Compass,
  Loader2,
  MapPin,
  Navigation,
  PencilLine,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { MapCanvas, type MapBase, type Position } from "@/components/maps/map-canvas";
import { CountrySelect } from "@/components/common/country-multi-select";
import { RegionSelect, regionsForCountry } from "@/components/common/region-select";
import { DEFAULT_TILE_URL } from "@/lib/maps/defaults";
import { toast } from "@/components/ui/toast-notification";
import { cn } from "@/lib/utils";

export interface CheckoutLocationDraft {
  country: string;
  firstName?: string;
  lastName?: string;
  address: string;
  apartment?: string;
  city: string;
  state: string;
  postalCode: string;
  phone?: string;
}

interface CheckoutLocationQuickPickerProps {
  locale: string;
  currentValues: CheckoutLocationDraft;
  onApplyAddress: (draft: Partial<CheckoutLocationDraft>) => void;
  onCompleteAndContinue?: () => void;
}

interface ReversePlaceResult {
  label?: string;
  street?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

const DEFAULT_CENTER: Position = [68.3578, 25.396]; // Hyderabad fallback if GPS denied

export function CheckoutLocationQuickPicker({
  locale,
  currentValues,
  onApplyAddress,
  onCompleteAndContinue,
}: CheckoutLocationQuickPickerProps) {
  const [mapOpen, setMapOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);

  // Map popup state
  const [locating, setLocating] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [pinPos, setPinPos] = useState<Position>(DEFAULT_CENTER);
  const [hasLocated, setHasLocated] = useState(false);
  const [resolvedPlace, setResolvedPlace] = useState<ReversePlaceResult | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);

  // Manual popup draft state
  const [draft, setDraft] = useState<CheckoutLocationDraft>(currentValues);

  const mapBase: MapBase = useMemo(
    () => ({
      rasterTileUrl: DEFAULT_TILE_URL,
      attribution: "© OpenStreetMap contributors",
    }),
    [],
  );

  const reverseLookup = useCallback(
    async (lng: number, lat: number) => {
      setResolving(true);
      setGeoError(null);
      try {
        const res = await fetch(
          `/api/maps/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&locale=${encodeURIComponent(locale)}`,
          { credentials: "same-origin" },
        );
        if (res.ok) {
          const body = await res.json();
          const place = body?.data?.place ?? body?.place;
          if (place) {
            setResolvedPlace({
              label: place.label,
              street: place.street || place.label,
              city: place.city,
              state: place.state,
              postalCode: place.postalCode,
              country: place.country,
            });
            return;
          }
        }
        // Fallback to general storefront reverse geocoder when store pin mode is off
        const fallback = await fetch(
          `/api/locations/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&locale=${encodeURIComponent(locale)}`,
          { credentials: "same-origin" },
        );
        if (fallback.ok) {
          const fb = await fallback.json();
          const loc = fb?.data ?? fb;
          if (loc && (loc.city || loc.label || loc.country)) {
            setResolvedPlace({
              label: loc.label || [loc.city, loc.state, loc.country].filter(Boolean).join(", "),
              street: loc.street || loc.area || loc.label || "",
              city: loc.city || "",
              state: loc.state || loc.region || "",
              postalCode: loc.postalCode || loc.postcode || "",
              country: loc.country || "",
            });
            return;
          }
        }
        setResolvedPlace({
          label: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          street: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        });
      } catch {
        setGeoError("Could not look up street name — you can still confirm or edit manually.");
      } finally {
        setResolving(false);
      }
    },
    [locale],
  );

  const requestCurrentLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError("Location permission is not supported on this browser. Please select manually.");
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextPos: Position = [position.coords.longitude, position.coords.latitude];
        setPinPos(nextPos);
        setHasLocated(true);
        setLocating(false);
        void reverseLookup(nextPos[0], nextPos[1]);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError("Location permission denied. Tap anywhere on the map to drop your pin, or use Select Manually.");
        } else {
          setGeoError("Unable to detect GPS right now. Tap the map to place your pin.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  }, [reverseLookup]);

  const handleOpenMap = () => {
    setMapOpen(true);
    if (!hasLocated) {
      requestCurrentLocation();
    }
  };

  const handleOpenManual = () => {
    setDraft({
      country: currentValues.country || "",
      firstName: currentValues.firstName || "",
      lastName: currentValues.lastName || "",
      address: currentValues.address || "",
      apartment: currentValues.apartment || "",
      city: currentValues.city || "",
      state: currentValues.state || "",
      postalCode: currentValues.postalCode || "",
      phone: currentValues.phone || "",
    });
    setManualOpen(true);
  };

  const handleConfirmMap = () => {
    if (!resolvedPlace) {
      toast.error("Please wait for your pin location or tap the map first.");
      return;
    }
    onApplyAddress({
      address: resolvedPlace.street || resolvedPlace.label || currentValues.address,
      city: resolvedPlace.city || currentValues.city,
      state: resolvedPlace.state || currentValues.state,
      postalCode: resolvedPlace.postalCode || currentValues.postalCode,
      country: resolvedPlace.country || currentValues.country,
    });
    setMapOpen(false);
    toast.success("Location applied to your delivery details.");
  };

  const handleConfirmManual = () => {
    if (!draft.country.trim()) {
      toast.error("Please select your country.");
      return;
    }
    if (!draft.address.trim() || !draft.city.trim()) {
      toast.error("Please enter your street address and city.");
      return;
    }
    onApplyAddress(draft);
    setManualOpen(false);
    toast.success("Delivery address confirmed.");
    onCompleteAndContinue?.();
  };

  const hasAddressSummary = Boolean(
    currentValues.address?.trim() || currentValues.city?.trim(),
  );

  return (
    <div className="space-y-3">
      {/* Two Easy Mobile-First Delivery Entry Choices */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={handleOpenMap}
          className="group flex items-center gap-3 rounded-2xl border border-primary/25 bg-primary/[0.06] px-4 py-3.5 text-left transition-all hover:bg-primary/[0.1] active:scale-[0.98]"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Navigation className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground">
              Get My Location
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              Auto-fill using GPS map pin
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={handleOpenManual}
          className="group flex items-center gap-3 rounded-2xl border border-border/70 bg-card px-4 py-3.5 text-left transition-all hover:bg-accent/60 active:scale-[0.98]"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-foreground">
            <PencilLine className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground">
              Select Manually
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              Pick country &amp; enter address
            </span>
          </span>
        </button>
      </div>

      {hasAddressSummary ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] px-3.5 py-2.5 text-xs">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground">Selected delivery address</p>
            <p className="truncate text-muted-foreground">
              {[
                currentValues.address,
                currentValues.city,
                currentValues.state,
                currentValues.country,
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
          </div>
        </div>
      ) : null}

      {/* Bottom Popup 1: GPS Map Location Picker */}
      <Sheet open={mapOpen} onOpenChange={setMapOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[90dvh] w-full max-w-[100vw] overflow-x-hidden overflow-y-auto overscroll-contain rounded-t-3xl px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4 sm:px-6"
        >
          <div className="mx-auto max-w-lg space-y-4">
            <SheetHeader className="p-0 text-left">
              <SheetTitle className="flex items-center gap-2 text-lg font-bold">
                <MapPin className="h-5 w-5 text-primary" />
                <span>Pin your delivery location</span>
              </SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground">
                Allow GPS permission or tap/drag the pin on the map to auto-fill your address.
              </SheetDescription>
            </SheetHeader>

            <div className="relative h-64 w-full overflow-hidden rounded-2xl border border-border/60 bg-muted">
              <MapCanvas
                base={mapBase}
                center={pinPos}
                zoom={hasLocated ? 16 : 12}
                focus={hasLocated ? { position: pinPos, zoom: 16 } : undefined}
                label="Delivery location map"
                className="h-full w-full"
                handles={[{ id: "delivery-pin", position: pinPos, label: "Drop here" }]}
                onMapClick={(position) => {
                  setPinPos(position);
                  setHasLocated(true);
                  void reverseLookup(position[0], position[1]);
                }}
                onHandleDrag={(_, position) => {
                  setPinPos(position);
                  setHasLocated(true);
                  void reverseLookup(position[0], position[1]);
                }}
              />
              <button
                type="button"
                onClick={requestCurrentLocation}
                disabled={locating}
                className="absolute bottom-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-background/95 px-3 py-1.5 text-xs font-semibold text-foreground shadow-md ring-1 ring-border/60 transition active:scale-95"
              >
                {locating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Compass className="h-3.5 w-3.5 text-primary" />
                )}
                <span>{locating ? "Locating..." : "Use GPS"}</span>
              </button>
            </div>

            {geoError ? (
              <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                {geoError}
              </p>
            ) : null}

            <div className="rounded-xl border border-border/60 bg-muted/40 p-3 text-xs">
              {resolving || locating ? (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span>Finding your exact address...</span>
                </div>
              ) : resolvedPlace ? (
                <div className="space-y-0.5">
                  <p className="font-semibold text-foreground">
                    {resolvedPlace.street || resolvedPlace.label}
                  </p>
                  <p className="text-muted-foreground">
                    {[resolvedPlace.city, resolvedPlace.state, resolvedPlace.postalCode, resolvedPlace.country]
                      .filter(Boolean)
                      .join(", ") || "Pin selected"}
                  </p>
                </div>
              ) : (
                <p className="text-muted-foreground">
                  Tap anywhere on the map or press &ldquo;Use GPS&rdquo; to select your location.
                </p>
              )}
            </div>

            <div className="flex gap-2.5">
              <Button
                type="button"
                variant="outline"
                className="h-11 flex-1 rounded-xl"
                onClick={() => {
                  setMapOpen(false);
                  handleOpenManual();
                }}
              >
                Select Manually
              </Button>
              <Button
                type="button"
                className="h-11 flex-1 rounded-xl font-semibold"
                disabled={!resolvedPlace || resolving || locating}
                onClick={handleConfirmMap}
              >
                Confirm Location
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Bottom Popup 2: Manual Country + Address Popup */}
      <Sheet open={manualOpen} onOpenChange={setManualOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[90dvh] w-full max-w-[100vw] overflow-x-hidden overflow-y-auto overscroll-contain rounded-t-3xl px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4 sm:px-6"
        >
          <div className="mx-auto max-w-lg space-y-4">
            <SheetHeader className="p-0 text-left">
              <SheetTitle className="text-lg font-bold">
                Enter delivery address
              </SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground">
                Select your country first and fill in your delivery details.
              </SheetDescription>
            </SheetHeader>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Country</Label>
                <CountrySelect
                  value={draft.country}
                  onChange={(value) => {
                    const nextRegions = regionsForCountry(value);
                    const stateStillValid =
                      nextRegions.length === 0 ||
                      nextRegions.some(
                        (r) => r.label.trim().toLowerCase() === draft.state.trim().toLowerCase(),
                      );
                    setDraft((prev) => ({
                      ...prev,
                      country: value,
                      state: stateStillValid ? prev.state : "",
                    }));
                  }}
                  ariaLabel="Country"
                  placeholder="Select country"
                  searchPlaceholder="Search country..."
                  triggerClassName="h-11 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">First name</Label>
                  <Input
                    value={draft.firstName || ""}
                    onChange={(e) => setDraft((prev) => ({ ...prev, firstName: e.target.value }))}
                    placeholder="First name"
                    className="h-11 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Last name</Label>
                  <Input
                    value={draft.lastName || ""}
                    onChange={(e) => setDraft((prev) => ({ ...prev, lastName: e.target.value }))}
                    placeholder="Last name"
                    className="h-11 rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Street address</Label>
                <Input
                  value={draft.address}
                  onChange={(e) => setDraft((prev) => ({ ...prev, address: e.target.value }))}
                  placeholder="House #, Street, Area"
                  className="h-11 rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Apartment / Suite (optional)</Label>
                <Input
                  value={draft.apartment || ""}
                  onChange={(e) => setDraft((prev) => ({ ...prev, apartment: e.target.value }))}
                  placeholder="Flat, floor, landmark"
                  className="h-11 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">City</Label>
                  <Input
                    value={draft.city}
                    onChange={(e) => setDraft((prev) => ({ ...prev, city: e.target.value }))}
                    placeholder="City"
                    className="h-11 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Postal code</Label>
                  <Input
                    value={draft.postalCode}
                    onChange={(e) => setDraft((prev) => ({ ...prev, postalCode: e.target.value }))}
                    placeholder="Postal code"
                    className="h-11 rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">State / Province</Label>
                <RegionSelect
                  id="checkout-manual-state"
                  country={draft.country}
                  value={draft.state}
                  onChange={(value) => setDraft((prev) => ({ ...prev, state: value }))}
                  label="State / Province"
                  searchPlaceholder="Search state..."
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Phone number</Label>
                <Input
                  type="tel"
                  value={draft.phone || ""}
                  onChange={(e) => setDraft((prev) => ({ ...prev, phone: e.target.value }))}
                  placeholder="+92 300 0000000"
                  className="h-11 rounded-xl"
                />
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <Button
                type="button"
                variant="outline"
                className="h-11 flex-1 rounded-xl"
                onClick={() => setManualOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className={cn("h-11 flex-1 rounded-xl font-semibold")}
                onClick={handleConfirmManual}
              >
                Confirm &amp; Continue
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
