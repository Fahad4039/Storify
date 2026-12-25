"use client";

import { useMemo, useState } from "react";
import {
  Check,
  ChevronRight,
  Globe,
  Loader2,
  MapPin,
  Navigation,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export interface CheckoutLocationPayload {
  country: string;
  address: string;
  apartment?: string;
  city: string;
  state: string;
  postalCode: string;
}

interface CountryOption {
  value: string;
  label: string;
  code?: string;
}

interface CheckoutLocationPopupsProps {
  countries: CountryOption[];
  currentValues: CheckoutLocationPayload;
  onConfirmLocation: (payload: CheckoutLocationPayload, advanceToShipping: boolean) => void;
}

/**
 * Storify v3.4.5 Mobile-Friendly Checkout Location Launcher:
 * Option 1: "Get My Location" -> bottom Sheet with GPS permission + interactive Map + auto-fill.
 * Option 2: "Select Manually" -> bottom Sheet with searchable Country picker + clean address fields.
 */
export function CheckoutLocationPopups({
  countries,
  currentValues,
  onConfirmLocation,
}: CheckoutLocationPopupsProps) {
  const [gpsOpen, setGpsOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);

  // GPS state
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [gpsDraft, setGpsDraft] = useState<CheckoutLocationPayload>(currentValues);

  // Manual popup state
  const [manualStep, setManualStep] = useState<"country" | "details">("country");
  const [countryQuery, setCountryQuery] = useState("");
  const [manualDraft, setManualDraft] = useState<CheckoutLocationPayload>(currentValues);

  const filteredCountries = useMemo(() => {
    const q = countryQuery.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.value.toLowerCase().includes(q) ||
        (c.code ? c.code.toLowerCase().includes(q) : false),
    );
  }, [countries, countryQuery]);

  const requestGpsLocation = () => {
    setGpsError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("Location is not supported on this browser. Please select manually.");
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        setCoords({ lat, lon });
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&accept-language=en`,
          );
          if (res.ok) {
            const data = (await res.json()) as {
              display_name?: string;
              address?: Record<string, string | undefined>;
            };
            const addr = data.address ?? {};
            const isoCountry = (addr.country_code || "").toUpperCase();
            const rawCountryName = (addr.country || "").trim().toLowerCase();
            const matchedCountry =
              countries.find(
                (c) =>
                  (c.code && c.code.toUpperCase() === isoCountry) ||
                  c.value.toUpperCase() === isoCountry ||
                  (rawCountryName && c.label.toLowerCase() === rawCountryName),
              )?.value ||
              currentValues.country ||
              countries[0]?.value ||
              "United States";
            const streetParts = [addr.house_number, addr.road, addr.suburb, addr.neighbourhood]
              .filter(Boolean)
              .join(", ");
            const city =
              addr.city || addr.town || addr.village || addr.county || "";
            const state = addr.state || addr.region || "";
            const postalCode = addr.postcode || "";

            setGpsDraft({
              country: matchedCountry,
              address: streetParts || data.display_name || "",
              apartment: currentValues.apartment || "",
              city,
              state,
              postalCode,
            });
          }
        } catch {
          // Coordinates still work on the map; user can edit fields below
        } finally {
          setGpsLoading(false);
        }
      },
      (err) => {
        setGpsLoading(false);
        setGpsError(
          err.code === 1
            ? "Location permission denied. Please allow location access or choose Select Manually."
            : "Could not get your location right now. You can select manually instead.",
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };

  const openGpsPopup = () => {
    setGpsDraft(currentValues);
    setGpsOpen(true);
    requestGpsLocation();
  };

  const openManualPopup = () => {
    setManualDraft(currentValues);
    setCountryQuery("");
    setManualStep("country");
    setManualOpen(true);
  };

  const mapEmbedUrl = coords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${coords.lon - 0.01},${coords.lat - 0.01},${coords.lon + 0.01},${coords.lat + 0.01}&layer=mapnik&marker=${coords.lat},${coords.lon}`
    : null;

  const selectedCountryLabel =
    countries.find((c) => c.value === manualDraft.country)?.label ||
    manualDraft.country ||
    "Select country";

  return (
    <>
      {/* Two Fast Mobile-Friendly Location Options */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={openGpsPopup}
          className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-primary/25 bg-primary/[0.06] px-4 py-3 text-left transition-all hover:bg-primary/[0.11] active:scale-[0.98]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
            <Navigation className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground">
              Get My Location
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">
              Auto-fill using GPS &amp; map
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </button>

        <button
          type="button"
          onClick={openManualPopup}
          className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-border/60 bg-foreground/[0.03] px-4 py-3 text-left transition-all hover:bg-foreground/[0.06] active:scale-[0.98] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-foreground/10 text-foreground">
            <MapPin className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground">
              Select Manually
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">
              Pick country &amp; enter address
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>

      {/* Bottom Popup 1: Get My Location + Interactive Map */}
      <Sheet open={gpsOpen} onOpenChange={setGpsOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="flex max-h-[86dvh] flex-col gap-0 overflow-hidden rounded-t-3xl border-0 p-0 sm:max-w-lg"
        >
          <SheetHeader className="shrink-0 flex-row items-center justify-between border-b border-border/40 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Navigation className="h-4 w-4 text-primary" />
              <SheetTitle className="text-base font-bold">
                Get My Location
              </SheetTitle>
            </div>
            <button
              type="button"
              onClick={requestGpsLocation}
              disabled={gpsLoading}
              className="text-xs font-semibold text-primary hover:underline disabled:opacity-50"
            >
              {gpsLoading ? "Locating..." : "Refresh GPS"}
            </button>
          </SheetHeader>

          <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            {/* Map preview */}
            <div className="relative h-48 w-full overflow-hidden rounded-2xl bg-muted/60">
              {gpsLoading ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  <span>Requesting location permission...</span>
                </div>
              ) : mapEmbedUrl ? (
                <iframe
                  title="Selected location map"
                  src={mapEmbedUrl}
                  className="h-full w-full border-0"
                  loading="lazy"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-xs text-muted-foreground">
                  <MapPin className="h-6 w-6 opacity-50" />
                  <span>{gpsError || "Tap Refresh GPS to locate you on the map."}</span>
                </div>
              )}
            </div>

            {gpsError ? (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
                <span>{gpsError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setGpsOpen(false);
                    openManualPopup();
                  }}
                  className="shrink-0 font-semibold underline"
                >
                  Manual
                </button>
              </div>
            ) : null}

            {/* Editable detected fields */}
            <div className="space-y-2.5">
              <Input
                value={gpsDraft.address}
                onChange={(e) => setGpsDraft((p) => ({ ...p, address: e.target.value }))}
                placeholder="Street address"
                className="h-11 rounded-xl"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <Input
                  value={gpsDraft.city}
                  onChange={(e) => setGpsDraft((p) => ({ ...p, city: e.target.value }))}
                  placeholder="City"
                  className="h-11 rounded-xl"
                />
                <Input
                  value={gpsDraft.postalCode}
                  onChange={(e) => setGpsDraft((p) => ({ ...p, postalCode: e.target.value }))}
                  placeholder="Postal code"
                  className="h-11 rounded-xl"
                />
              </div>
            </div>

            <Button
              type="button"
              size="lg"
              className="h-12 w-full rounded-xl font-bold"
              onClick={() => {
                onConfirmLocation(gpsDraft, true);
                setGpsOpen(false);
              }}
            >
              Confirm Location &amp; Continue to Shipping
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Bottom Popup 2: Select Manually (Country -> Details -> Shipping) */}
      <Sheet open={manualOpen} onOpenChange={setManualOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="flex max-h-[86dvh] flex-col gap-0 overflow-hidden rounded-t-3xl border-0 p-0 sm:max-w-lg"
        >
          <SheetHeader className="shrink-0 flex-row items-center justify-between border-b border-border/40 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary" />
              <SheetTitle className="text-base font-bold">
                {manualStep === "country" ? "1. Select Country" : "2. Delivery Details"}
              </SheetTitle>
            </div>
            {manualStep === "details" ? (
              <button
                type="button"
                onClick={() => setManualStep("country")}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Change country
              </button>
            ) : null}
          </SheetHeader>

          <div className="flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-5 py-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            {manualStep === "country" ? (
              <>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={countryQuery}
                    onChange={(e) => setCountryQuery(e.target.value)}
                    placeholder="Search country..."
                    className="h-10 w-full rounded-xl border border-border/70 bg-background pl-9 pr-3 text-sm outline-none focus:border-primary"
                  />
                </div>
                <div className="grid max-h-[50dvh] grid-cols-1 gap-1 overflow-y-auto pr-1 sm:grid-cols-2">
                  {filteredCountries.map((country) => {
                    const selected = country.value === manualDraft.country;
                    return (
                      <button
                        key={country.value}
                        type="button"
                        onClick={() => {
                          setManualDraft((p) => ({ ...p, country: country.value }));
                          setManualStep("details");
                        }}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors",
                          selected
                            ? "border-primary bg-primary/10 font-semibold text-foreground"
                            : "border-transparent text-foreground/85 hover:bg-muted/60",
                        )}
                      >
                        <span className="truncate">{country.label}</span>
                        {selected ? <Check className="h-4 w-4 shrink-0 text-primary" /> : null}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl bg-foreground/[0.04] px-3.5 py-2 text-xs text-muted-foreground">
                  Country: <span className="font-semibold text-foreground">{selectedCountryLabel}</span>
                </div>
                <Input
                  value={manualDraft.address}
                  onChange={(e) => setManualDraft((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Street address, house / building"
                  className="h-11 rounded-xl"
                />
                <Input
                  value={manualDraft.apartment || ""}
                  onChange={(e) => setManualDraft((p) => ({ ...p, apartment: e.target.value }))}
                  placeholder="Apartment, suite, landmark (optional)"
                  className="h-11 rounded-xl"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <Input
                    value={manualDraft.city}
                    onChange={(e) => setManualDraft((p) => ({ ...p, city: e.target.value }))}
                    placeholder="City"
                    className="h-11 rounded-xl"
                  />
                  <Input
                    value={manualDraft.state}
                    onChange={(e) => setManualDraft((p) => ({ ...p, state: e.target.value }))}
                    placeholder="State / Province"
                    className="h-11 rounded-xl"
                  />
                </div>
                <Input
                  value={manualDraft.postalCode}
                  onChange={(e) => setManualDraft((p) => ({ ...p, postalCode: e.target.value }))}
                  placeholder="Postal / ZIP code"
                  className="h-11 rounded-xl"
                />
                <Button
                  type="button"
                  size="lg"
                  className="h-12 w-full rounded-xl font-bold"
                  onClick={() => {
                    onConfirmLocation(manualDraft, true);
                    setManualOpen(false);
                  }}
                >
                  Confirm &amp; Continue to Shipping
                </Button>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
