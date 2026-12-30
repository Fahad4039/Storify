"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  BookmarkCheck,
  Check,
  Loader2,
  LocateFixed,
  MapPin,
  Maximize2,
  Pencil,
  Search,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "@/components/ui/toast-notification";
import {
  MapCanvas,
  type MapBase,
  type MapFocus,
  type MapHandle,
  type Position,
} from "@/components/maps/map-canvas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

export interface DetectedLocationResult {
  status: "ok" | "denied" | "unavailable";
  resolved?: ResolvedMapAddress;
  source: "gps" | "approximate" | "denied";
  accuracy?: number;
}

const FALLBACK_HD_VECTOR_BASE: MapBase = {
  styleUrl: "https://tiles.openfreemap.org/styles/liberty",
  styleUrlDark: "https://tiles.openfreemap.org/styles/positron",
  attribution: "© OpenFreeMap · OpenMapTiles · OpenStreetMap",
};

const SATELLITE_HD_BASE: MapBase = {
  rasterTileUrl:
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  attribution: "Tiles © Esri — Maxar, Earthstar Geographics",
};

// Default center (neutral regional fallback until GPS or pin is set)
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
  cachedMapBase = FALLBACK_HD_VECTOR_BASE;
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
    street =
      fullLabel ||
      [city, state, country].filter(Boolean).join(", ") ||
      `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }
  if (!fullLabel) {
    fullLabel = [street, city, state, postalCode, country].filter(Boolean).join(", ");
  }

  return { lat, lng, street, city, state, postalCode, country, fullLabel };
}

function requestBrowserPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

async function detectApproximateLocationFromNetwork(
  locale = "en",
): Promise<ResolvedMapAddress | null> {
  // 1. Fast IP geolocation via BigDataCloud client endpoint (works without lat/lng)
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=${encodeURIComponent(locale || "en")}`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (res.ok) {
      const data = await res.json();
      const lat = Number(data?.latitude);
      const lng = Number(data?.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
        const enriched = await reverseGeocodePoint(lat, lng, locale);
        return {
          ...enriched,
          city: enriched.city || String(data?.city || data?.locality || "").trim(),
          state: enriched.state || String(data?.principalSubdivision || "").trim(),
          postalCode: enriched.postalCode || String(data?.postcode || "").trim(),
          country: enriched.country || String(data?.countryName || "").trim(),
        };
      }
    }
  } catch {
    // Continue to second fallback
  }

  // 2. Fallback to ipwho.is
  try {
    const res = await fetch("https://ipwho.is/", {
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const data = await res.json();
      const lat = Number(data?.latitude);
      const lng = Number(data?.longitude);
      if (data?.success !== false && Number.isFinite(lat) && Number.isFinite(lng)) {
        const enriched = await reverseGeocodePoint(lat, lng, locale);
        return {
          ...enriched,
          city: enriched.city || String(data?.city || "").trim(),
          state: enriched.state || String(data?.region || "").trim(),
          postalCode: enriched.postalCode || String(data?.postal || "").trim(),
          country: enriched.country || String(data?.country || "").trim(),
        };
      }
    }
  } catch {
    // Continue
  }

  return null;
}

/**
 * Request pinpoint GPS via watchPosition refinement (Storify v3.5.2):
 * - Always calls geolocation fresh (`maximumAge: 0`) so mobile browsers prompt again whenever allowed.
 * - Samples up to ~3.5s after first fix (or stops immediately once accuracy <= 25m) to lock onto
 *   the user's exact pinpoint spot rather than settling for a coarse cell-tower reading.
 */
function requestPinpointGpsPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      reject(new Error("Geolocation unavailable"));
      return;
    }
    let best: GeolocationPosition | null = null;
    let settled = false;
    let refineTimer: number | null = null;
    let hardTimer: number | null = null;
    let watchId: number | null = null;

    const cleanup = () => {
      if (watchId !== null) {
        try {
          navigator.geolocation.clearWatch(watchId);
        } catch {
          // Ignore
        }
        watchId = null;
      }
      if (refineTimer !== null) {
        window.clearTimeout(refineTimer);
        refineTimer = null;
      }
      if (hardTimer !== null) {
        window.clearTimeout(hardTimer);
        hardTimer = null;
      }
    };

    const finishOk = (pos: GeolocationPosition) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(pos);
    };

    const finishErr = (err: unknown) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    hardTimer = window.setTimeout(() => {
      if (best) {
        finishOk(best);
      } else {
        finishErr({ code: 3, message: "Timeout" });
      }
    }, 18000);

    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const acc = pos.coords.accuracy ?? 9999;
        if (!best || acc < (best.coords.accuracy ?? 9999)) {
          best = pos;
        }
        // Pinpoint lock achieved (<= 25m): finish immediately
        if (acc <= 25) {
          finishOk(best);
          return;
        }
        // Otherwise wait briefly (up to 3.5s) for GPS satellite refinement
        if (refineTimer === null) {
          refineTimer = window.setTimeout(() => {
            if (best) finishOk(best);
          }, 3500);
        }
      },
      (err) => {
        if (best) {
          finishOk(best);
        } else {
          finishErr(err);
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 16000,
        maximumAge: 0,
      },
    );
  });
}

/**
 * Optional approximate area lookup (only called when explicitly requested by user).
 */
export async function detectApproximateLocation(
  locale = "en",
): Promise<ResolvedMapAddress> {
  const approx = await detectApproximateLocationFromNetwork(locale);
  if (approx) return approx;
  return reverseGeocodePoint(DEFAULT_CENTER[1], DEFAULT_CENTER[0], locale);
}

/**
 * Pinpoint-first location detection (Storify v3.5.2):
 * - Always requests fresh high-accuracy GPS (`maximumAge: 0`) with satellite refinement.
 * - If the mobile browser denies permission (`code === 1`), returns `{ status: "denied" }`
 *   instead of silently dropping an inaccurate city-center pin, so the UI can re-ask cleanly.
 */
export async function detectDeviceLocation(
  locale = "en",
): Promise<DetectedLocationResult> {
  if (typeof window !== "undefined" && "geolocation" in navigator) {
    try {
      const pos = await requestPinpointGpsPosition();
      const resolved = await reverseGeocodePoint(
        pos.coords.latitude,
        pos.coords.longitude,
        locale,
      );
      return {
        status: "ok",
        resolved,
        source: "gps",
        accuracy: Math.round(pos.coords.accuracy || 0),
      };
    } catch (firstErr) {
      const code = (firstErr as GeolocationPositionError | null)?.code;
      if (code === 1) {
        return { status: "denied", source: "denied" };
      }
      // Non-permission GPS timeout/signal issue: retry once with fresh getCurrentPosition
      try {
        const pos = await requestBrowserPosition({
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 0,
        });
        const resolved = await reverseGeocodePoint(
          pos.coords.latitude,
          pos.coords.longitude,
          locale,
        );
        return {
          status: "ok",
          resolved,
          source: "gps",
          accuracy: Math.round(pos.coords.accuracy || 0),
        };
      } catch (secondErr) {
        const secondCode = (secondErr as GeolocationPositionError | null)?.code;
        if (secondCode === 1) {
          return { status: "denied", source: "denied" };
        }
      }
    }
  }

  return { status: "unavailable", source: "denied" };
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

interface MapSearchSuggestion {
  placeId: string;
  label: string;
  lat: number;
  lng: number;
}

export function CheckoutMapCanvas({
  pin,
  onPinChange,
  focus,
  loading = false,
  heightClass = "h-52 sm:h-56",
  label = "Delivery location map",
}: CheckoutMapCanvasProps) {
  const { resolvedTheme } = useAppTheme();
  const [base, setBase] = useState<MapBase>(cachedMapBase ?? FALLBACK_HD_VECTOR_BASE);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<MapSearchSuggestion[]>([]);
  const [fullFocus, setFullFocus] = useState<MapFocus | undefined>(focus);

  useEffect(() => {
    setFullFocus(focus);
  }, [focus]);

  useEffect(() => {
    let active = true;
    void fetchStoreMapBase().then((resolved) => {
      if (active) setBase(resolved);
    });
    return () => {
      active = false;
    };
  }, []);

  // Real-time location search inside the full-screen map
  useEffect(() => {
    if (!fullscreenOpen) return;
    const q = searchQuery.trim();
    if (q.length < 1) {
      setSuggestions([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const center = pin ?? DEFAULT_CENTER;
        const viewbox = `${(center[0] - 0.6).toFixed(4)},${(center[1] + 0.6).toFixed(4)},${(center[0] + 0.6).toFixed(4)},${(center[1] - 0.6).toFixed(4)}`;
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&namedetails=1&dedupe=0&limit=12&viewbox=${viewbox}&q=${encodeURIComponent(q)}`,
          {
            headers: { Accept: "application/json" },
            signal: controller.signal,
          },
        );
        if (!res.ok) return;
        const rows = await res.json();
        if (Array.isArray(rows)) {
          setSuggestions(
            rows
              .map((r: Record<string, unknown>) => ({
                placeId: String(r.place_id || Math.random()),
                label: String(r.display_name || "").trim(),
                lat: Number(r.lat),
                lng: Number(r.lon),
              }))
              .filter(
                (item) =>
                  item.label &&
                  Number.isFinite(item.lat) &&
                  Number.isFinite(item.lng),
              ),
          );
        }
      } catch {
        // Ignore aborted or transient search errors
      } finally {
        setSearching(false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [fullscreenOpen, searchQuery]);

  const handles = useMemo<MapHandle[]>(() => {
    if (!pin) return [];
    return [{ id: "delivery-pin", position: pin, label: "" }];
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

  const handleSelectSuggestion = (item: MapSearchSuggestion) => {
    const pos: Position = [item.lng, item.lat];
    setFullFocus({ position: pos, zoom: 16 });
    onPinChange(pos);
    setSearchQuery(item.label);
    setSuggestions([]);
  };

  return (
    <>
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
          zoom={pin ? 16 : 12}
          fit={false}
          focus={focus}
          handles={handles}
          onMapClick={handleMapClick}
          onHandleDrag={handleDrag}
          label={label}
          className="h-full w-full"
        />

        {/* Single clean Full-Screen expand button (zero clutter overlays) */}
        <button
          type="button"
          onClick={() => setFullscreenOpen(true)}
          aria-label="Open full-screen searchable map"
          className="absolute top-2.5 right-2.5 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-border/70 bg-background/92 text-foreground shadow-md backdrop-blur-md transition hover:bg-background active:scale-95"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Full-Screen Real-Time Searchable Map Portal (renders true full-screen below Checkout header logo even when opened from inside Saved Addresses popup) */}
      {fullscreenOpen && typeof document !== "undefined"
        ? createPortal(
            <div className="fixed inset-x-0 top-[56px] bottom-0 z-[220] flex flex-col bg-background">
              {/* Top Real-Time Search Bar right below Checkout header logo */}
              <div className="relative z-20 flex items-center gap-2 border-b border-border/60 bg-background px-3 py-2.5 shadow-sm">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search any street, shop, block, area, or city..."
                    autoFocus
                    className="h-10 w-full rounded-full border border-border/70 bg-muted/40 pr-9 pl-10 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
                  />
                  {searching ? (
                    <Loader2 className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
                  ) : searchQuery ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setSuggestions([]);
                      }}
                      aria-label="Clear search"
                      className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setFullscreenOpen(false)}
                  aria-label="Close full-screen map"
                  className="h-10 shrink-0 gap-1 rounded-full px-3.5 text-xs font-semibold"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Close</span>
                </Button>
              </div>

              {/* Live Search Suggestions Dropdown */}
              {suggestions.length > 0 ? (
                <div className="absolute top-[60px] right-3 left-3 z-30 max-h-72 overflow-y-auto rounded-2xl border border-border/70 bg-background/98 p-1.5 shadow-xl backdrop-blur-md">
                  {suggestions.map((item) => (
                    <button
                      key={item.placeId}
                      type="button"
                      onClick={() => handleSelectSuggestion(item)}
                      className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs transition hover:bg-muted"
                    >
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span className="line-clamp-2 font-medium text-foreground">
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}

              {/* Full-Screen Interactive Map Canvas */}
              <div className="relative flex-1">
                <MapCanvas
                  base={base}
                  theme={resolvedTheme === "dark" ? "dark" : "light"}
                  center={pin ?? DEFAULT_CENTER}
                  zoom={pin ? 16 : 12}
                  fit={false}
                  focus={fullFocus}
                  handles={handles}
                  onMapClick={handleMapClick}
                  onHandleDrag={handleDrag}
                  label="Full-screen searchable delivery map"
                  className="h-full w-full"
                />
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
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
  onEditSaved?: (index: number, updated: SavedCheckoutAddress) => Promise<void>;
  onDeleteSaved?: (index: number) => Promise<void>;
}

/**
 * Saved Addresses Popup (Storify v3.5.1):
 * - Smooth, unclipped mobile scrolling down to the very last address.
 * - Full Edit & Delete/Remove controls on every saved address card.
 * - Unlimited-retry Save Current Location using `detectDeviceLocation`.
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
  onEditSaved,
  onDeleteSaved,
}: SavedAddressesMapSheetProps) {
  const [pin, setPin] = useState<Position | null>(null);
  const [focus, setFocus] = useState<MapFocus | undefined>(undefined);
  const [resolving, setResolving] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pinDone, setPinDone] = useState(false);
  const [resolvedAddress, setResolvedAddress] = useState<ResolvedMapAddress | null>(null);

  // Inline Edit & Delete states
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<SavedCheckoutAddress | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteIndex, setConfirmDeleteIndex] = useState<number | null>(null);
  const [deletingIndex, setDeletingIndex] = useState<number | null>(null);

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
    setLocatingGps(true);
    try {
      const detected = await detectDeviceLocation(locale);
      if (detected.status === "ok" && detected.resolved) {
        const resolved = detected.resolved;
        const pos: Position = [resolved.lng, resolved.lat];
        setPin(pos);
        setFocus({ position: pos, zoom: 17 });
        setResolvedAddress(resolved);
        setPinDone(true);
        setSaving(true);
        await onSaveAndApplyAddress(resolved);
        onOpenChange(false);
      } else if (detected.status === "denied") {
        toast.info(
          "Please allow Location permission in your browser (tap the lock icon in the address bar), then tap Save Current Location again.",
        );
      } else {
        toast.info(
          "GPS signal is weak indoors. Tap your exact spot on the map or try again.",
        );
      }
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

  const startEditing = (idx: number, addr: SavedCheckoutAddress) => {
    setConfirmDeleteIndex(null);
    setEditingIndex(idx);
    setEditDraft({ ...addr });
  };

  const cancelEditing = () => {
    setEditingIndex(null);
    setEditDraft(null);
  };

  const commitEdit = async () => {
    if (editingIndex === null || !editDraft || !onEditSaved) return;
    if (!editDraft.street?.trim() || !editDraft.city?.trim() || !editDraft.country?.trim()) {
      toast.error("Street, city, and country are required.");
      return;
    }
    setSavingEdit(true);
    try {
      await onEditSaved(editingIndex, editDraft);
      setEditingIndex(null);
      setEditDraft(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const commitDelete = async (idx: number) => {
    if (!onDeleteSaved) return;
    setDeletingIndex(idx);
    try {
      await onDeleteSaved(idx);
      setConfirmDeleteIndex(null);
      if (editingIndex === idx) {
        setEditingIndex(null);
        setEditDraft(null);
      }
    } finally {
      setDeletingIndex(null);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto flex max-h-[88dvh] w-full max-w-xl flex-col gap-0 overflow-hidden rounded-t-3xl border-t border-border/60 bg-background/95 p-0 backdrop-blur-xl"
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <SheetHeader className="shrink-0 border-b border-border/50 px-5 pb-3 pt-3.5 text-left">
            <SheetTitle className="text-base font-bold">Saved Addresses</SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              Pin a spot on the map, use your current location, or manage your saved addresses below.
            </SheetDescription>
          </SheetHeader>

          <div
            className="min-h-0 flex-1 touch-pan-y space-y-4 overflow-y-auto overscroll-contain px-5 pt-4 pb-[max(2.5rem,env(safe-area-inset-bottom))]"
            style={{ WebkitOverflowScrolling: "touch" }}
          >
            {/* 1. Top: Real-Time Interactive Map */}
            <div className="space-y-2.5">
              <CheckoutMapCanvas
                pin={pin}
                onPinChange={(pos) => void handlePinChange(pos)}
                focus={focus}
                loading={resolving}
                heightClass="h-40 sm:h-48"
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
                      <p className="font-semibold text-foreground break-words">
                        {resolvedAddress.street}
                      </p>
                      <p className="text-muted-foreground break-words">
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

            {/* 3. Bottom: Saved Addresses List with Edit & Remove/Delete */}
            <div className="space-y-2.5 pb-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Your Saved Addresses
                </h4>
                <span className="text-[11px] text-muted-foreground">
                  {savedAddresses.length} saved
                </span>
              </div>

              {savedAddresses.length > 0 ? (
                <div className="space-y-2.5">
                  {savedAddresses.map((addr, idx) => {
                    const isSelected = selectedIndex === idx;
                    const isEditing = editingIndex === idx && editDraft !== null;
                    const isConfirmingDelete = confirmDeleteIndex === idx;
                    const isDeleting = deletingIndex === idx;
                    const nameLine = [addr.firstName, addr.lastName]
                      .filter(Boolean)
                      .join(" ")
                      .trim();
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

                    if (isEditing && editDraft) {
                      return (
                        <div
                          key={`saved-addr-edit-${addr._id || idx}`}
                          className="space-y-2.5 rounded-2xl border border-primary/40 bg-muted/25 p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-foreground">
                              Edit Address
                            </span>
                            <button
                              type="button"
                              onClick={cancelEditing}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                              aria-label="Cancel edit"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              value={editDraft.firstName || ""}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, firstName: e.target.value })
                              }
                              placeholder="First name"
                              className="h-9 rounded-xl text-xs"
                            />
                            <Input
                              value={editDraft.lastName || ""}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, lastName: e.target.value })
                              }
                              placeholder="Last name"
                              className="h-9 rounded-xl text-xs"
                            />
                          </div>

                          <Input
                            value={editDraft.street || ""}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, street: e.target.value })
                            }
                            placeholder="Street address"
                            className="h-9 rounded-xl text-xs"
                          />

                          <Input
                            value={editDraft.apartment || ""}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, apartment: e.target.value })
                            }
                            placeholder="House number, building, street"
                            className="h-9 rounded-xl text-xs"
                          />

                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              value={editDraft.city || ""}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, city: e.target.value })
                              }
                              placeholder="City"
                              className="h-9 rounded-xl text-xs"
                            />
                            <Input
                              value={editDraft.state || ""}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, state: e.target.value })
                              }
                              placeholder="State / Region"
                              className="h-9 rounded-xl text-xs"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              value={editDraft.postalCode || ""}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, postalCode: e.target.value })
                              }
                              placeholder="Postal / ZIP"
                              className="h-9 rounded-xl text-xs"
                            />
                            <Input
                              value={editDraft.country || ""}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, country: e.target.value })
                              }
                              placeholder="Country"
                              className="h-9 rounded-xl text-xs"
                            />
                          </div>

                          <Input
                            value={editDraft.phone || ""}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, phone: e.target.value })
                            }
                            placeholder="Phone (optional)"
                            className="h-9 rounded-xl text-xs"
                          />

                          <div className="flex items-center justify-end gap-2 pt-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={cancelEditing}
                              className="h-8 rounded-xl px-3 text-xs"
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={savingEdit}
                              onClick={() => void commitEdit()}
                              className="h-8 rounded-xl px-3.5 text-xs font-semibold"
                            >
                              {savingEdit ? (
                                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Check className="mr-1.5 h-3.5 w-3.5" />
                              )}
                              Save Changes
                            </Button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={`saved-addr-${addr._id || idx}-${addr.street || "addr"}`}
                        className={cn(
                          "rounded-2xl border p-3.5 transition-colors",
                          isSelected
                            ? "border-foreground/50 bg-muted/50"
                            : "border-border/60 bg-background/60 hover:bg-muted/35",
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectSaved(idx);
                              onOpenChange(false);
                            }}
                            className="flex min-w-0 flex-1 items-start gap-3 text-left"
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
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="text-sm font-semibold text-foreground break-words">
                                  {nameLine || addr.label || "Saved address"}
                                </p>
                                {addr.isDefault ? (
                                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                    Default
                                  </span>
                                ) : null}
                              </div>
                              <p className="text-xs leading-relaxed text-muted-foreground break-words">
                                {detailLine}
                              </p>
                              {addr.phone ? (
                                <p className="text-[11px] text-muted-foreground/90">
                                  {addr.phone}
                                </p>
                              ) : null}
                            </div>
                          </button>

                          {isAuthenticated && (onEditSaved || onDeleteSaved) ? (
                            <div className="flex shrink-0 items-center gap-1">
                              {onEditSaved ? (
                                <button
                                  type="button"
                                  onClick={() => startEditing(idx, addr)}
                                  aria-label="Edit saved address"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-border/60 bg-background/80 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                              ) : null}
                              {onDeleteSaved ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDeleteIndex(
                                      isConfirmingDelete ? null : idx,
                                    )
                                  }
                                  aria-label="Delete saved address"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-border/60 bg-background/80 text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              ) : null}
                            </div>
                          ) : null}
                        </div>

                        {isConfirmingDelete ? (
                          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/50 pt-2.5">
                            <span className="text-xs font-medium text-destructive">
                              Remove this saved address?
                            </span>
                            <div className="flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setConfirmDeleteIndex(null)}
                                className="h-7 rounded-lg px-2.5 text-xs"
                              >
                                Cancel
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                disabled={isDeleting}
                                onClick={() => void commitDelete(idx)}
                                className="h-7 rounded-lg px-2.5 text-xs font-semibold"
                              >
                                {isDeleting ? (
                                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                                ) : null}
                                Delete
                              </Button>
                            </div>
                          </div>
                        ) : null}
                      </div>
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
