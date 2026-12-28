"use client";

import { useCallback, useState } from "react";
import { Check, Loader2, LocateFixed } from "lucide-react";
import { toast } from "@/components/ui/toast-notification";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  CheckoutMapCanvas,
  reverseGeocodePoint,
  type ResolvedMapAddress,
} from "@/components/checkout/checkout-map-picker";
import type { MapFocus, Position } from "@/components/maps/map-canvas";

interface CheckoutBillingMapSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locale: string;
  onApplyBillingAddress: (resolved: ResolvedMapAddress) => void;
}

/**
 * Compact Popup Map Picker for Billing Address on the Payment Step (Storify v3.4.9).
 * Opens in a bottom-sheet popup (never full-screen) so shoppers can pin or detect
 * their billing address with the exact same live map experience as Delivery.
 */
export function CheckoutBillingMapSheet({
  open,
  onOpenChange,
  locale,
  onApplyBillingAddress,
}: CheckoutBillingMapSheetProps) {
  const [pin, setPin] = useState<Position | null>(null);
  const [focus, setFocus] = useState<MapFocus | undefined>(undefined);
  const [resolving, setResolving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [resolved, setResolved] = useState<ResolvedMapAddress | null>(null);

  const handlePinChange = useCallback(
    async (pos: Position) => {
      setPin(pos);
      setResolving(true);
      try {
        const result = await reverseGeocodePoint(pos[1], pos[0], locale);
        setResolved(result);
      } finally {
        setResolving(false);
      }
    },
    [locale],
  );

  const handleUseGps = useCallback(async () => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      toast.error("Location is not supported on this device.");
      return;
    }
    setLocating(true);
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
      const result = await reverseGeocodePoint(position.coords.latitude, position.coords.longitude, locale);
      setResolved(result);
    } catch {
      toast.error("Could not detect current location. Please pin it on the map.");
    } finally {
      setLocating(false);
      setResolving(false);
    }
  }, [locale]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[82dvh] w-full max-w-xl overflow-hidden rounded-t-3xl border-t border-border/60 bg-background/95 p-0 backdrop-blur-xl"
      >
        <div className="flex max-h-[82dvh] flex-col">
          <SheetHeader className="border-b border-border/50 px-5 pb-3 pt-4 text-left">
            <SheetTitle className="text-base font-bold">Select Billing Address on Map</SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              Pin your billing location on the map or use your current location to auto-fill all billing fields.
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-5 py-4">
            <CheckoutMapCanvas
              pin={pin}
              onPinChange={(pos) => void handlePinChange(pos)}
              focus={focus}
              loading={resolving || locating}
              heightClass="h-52 sm:h-56"
              hintText="Tap on map or drag pin for billing address"
              label="Billing address map picker"
            />

            <Button
              type="button"
              variant="outline"
              disabled={locating || resolving}
              onClick={() => void handleUseGps()}
              className="h-11 w-full gap-2 rounded-2xl border-border/70 bg-background/80 text-sm font-semibold text-foreground hover:bg-muted/60"
            >
              {locating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LocateFixed className="h-4 w-4" />
              )}
              <span>{locating ? "Locating..." : "Get Current Location"}</span>
            </Button>

            {resolved ? (
              <div className="rounded-2xl border border-border/60 bg-muted/25 p-3.5 text-xs">
                <p className="font-semibold text-foreground">{resolved.street}</p>
                <p className="mt-0.5 text-muted-foreground">
                  {[resolved.city, resolved.state, resolved.postalCode, resolved.country]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2.5 border-t border-border/50 bg-background/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-11 flex-1 rounded-2xl font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!resolved || resolving}
              onClick={() => {
                if (!resolved) return;
                onApplyBillingAddress(resolved);
                onOpenChange(false);
              }}
              className="h-11 flex-1 gap-1.5 rounded-2xl font-semibold"
            >
              <Check className="h-4 w-4" />
              <span>Use This Address</span>
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
