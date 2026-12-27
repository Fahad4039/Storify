"use client";

import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog";
import { ShoppingBag, Trash2 } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { Button } from "@/components/ui/button";

export interface TossOutPendingItem {
  productId: string;
  variantId?: string;
  name: string;
  image?: string | null;
  quantity?: number;
  variantText?: string;
  direction?: 1 | -1;
}

interface TossOutConfirmDialogProps {
  item: TossOutPendingItem | null;
  onCancel: () => void;
  onConfirm: (item: TossOutPendingItem) => void;
}

/**
 * Confirmation popup shown before tossing an item out of the Cart Drawer or
 * full Cart page. Uses z-[150]/z-[155] so it always renders cleanly above the
 * slide-over CartDrawer (z-[90]).
 */
export function TossOutConfirmDialog({
  item,
  onCancel,
  onConfirm,
}: TossOutConfirmDialogProps) {
  return (
    <AlertDialogPrimitive.Root
      open={Boolean(item)}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <AlertDialogPrimitive.Portal>
        <AlertDialogPrimitive.Overlay className="fixed inset-0 z-[150] bg-black/55 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <AlertDialogPrimitive.Content className="fixed left-1/2 top-1/2 z-[155] grid w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 gap-4 rounded-3xl border border-border/60 bg-background/95 p-5 shadow-2xl backdrop-blur-2xl duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 dark:border-white/12 dark:bg-zinc-950/95">
          <div className="flex flex-col items-center text-center">
            <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-destructive/12 text-destructive ring-1 ring-destructive/20">
              <Trash2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <AlertDialogPrimitive.Title className="text-base font-bold tracking-tight text-foreground">
              Want to sure to toss out this item?
            </AlertDialogPrimitive.Title>
            <AlertDialogPrimitive.Description className="mt-1 text-xs leading-relaxed text-muted-foreground">
              This will remove the item below from your cart.
            </AlertDialogPrimitive.Description>
          </div>

          {item ? (
            <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-muted/35 p-2.5">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-border/50 bg-background p-1">
                {item.image ? (
                  <AppImage
                    src={item.image}
                    alt={item.name}
                    fill
                    sizes="56px"
                    className="object-contain p-0.5"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted-foreground">
                    <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1 text-left">
                <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                  {item.name}
                </p>
                {item.variantText ? (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {item.variantText}
                  </p>
                ) : null}
                {typeof item.quantity === "number" && item.quantity > 0 ? (
                  <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                    Qty: {item.quantity}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <AlertDialogPrimitive.Cancel asChild>
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                className="h-11 rounded-2xl font-semibold"
              >
                Keep item
              </Button>
            </AlertDialogPrimitive.Cancel>
            <AlertDialogPrimitive.Action asChild>
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  if (item) onConfirm(item);
                }}
                className="h-11 gap-1.5 rounded-2xl font-semibold"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Toss out</span>
              </Button>
            </AlertDialogPrimitive.Action>
          </div>
        </AlertDialogPrimitive.Content>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  );
}
