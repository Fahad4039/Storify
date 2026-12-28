"use client";

import { useEffect, useState } from "react";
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
 * full Cart page. Keeps the last item cached during the brief close transition
 * so the product name never disappears before the popup closes, and stops
 * click/pointer propagation so closing never re-triggers elements underneath.
 */
export function TossOutConfirmDialog({
  item,
  onCancel,
  onConfirm,
}: TossOutConfirmDialogProps) {
  const [cachedItem, setCachedItem] = useState<TossOutPendingItem | null>(item);

  useEffect(() => {
    if (item) {
      setCachedItem(item);
    }
  }, [item]);

  const displayItem = item ?? cachedItem;

  return (
    <AlertDialogPrimitive.Root
      open={Boolean(item)}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <AlertDialogPrimitive.Portal>
        <AlertDialogPrimitive.Overlay
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-0 z-[150] bg-black/55 backdrop-blur-sm"
        />
        <AlertDialogPrimitive.Content
          onClick={(e) => e.stopPropagation()}
          onPointerDownOutside={(e) => e.preventDefault()}
          className="fixed left-1/2 top-1/2 z-[155] grid w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 gap-3.5 rounded-3xl border border-border/60 bg-background/95 p-5 shadow-2xl backdrop-blur-2xl dark:border-white/12 dark:bg-zinc-950/95"
        >
          <div className="flex flex-col items-center text-center">
            <span className="mb-2.5 grid h-11 w-11 place-items-center rounded-2xl bg-destructive/12 text-destructive ring-1 ring-destructive/20">
              <Trash2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <AlertDialogPrimitive.Title className="text-[15px] font-bold tracking-tight text-foreground">
              Want to sure to toss out this item?
            </AlertDialogPrimitive.Title>
            <AlertDialogPrimitive.Description className="mt-1 text-xs leading-relaxed text-muted-foreground">
              This will remove the item below from your cart.
            </AlertDialogPrimitive.Description>
          </div>

          {displayItem ? (
            <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-muted/35 p-2.5">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-border/50 bg-background p-1">
                {displayItem.image ? (
                  <AppImage
                    src={displayItem.image}
                    alt={displayItem.name}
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
                <p className="break-words [overflow-wrap:anywhere] text-sm font-semibold leading-snug text-foreground">
                  {displayItem.name}
                </p>
                {displayItem.variantText ? (
                  <p className="mt-0.5 break-words [overflow-wrap:anywhere] text-xs text-muted-foreground">
                    {displayItem.variantText}
                  </p>
                ) : null}
                {typeof displayItem.quantity === "number" &&
                displayItem.quantity > 0 ? (
                  <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                    Qty: {displayItem.quantity}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={(e) => {
                e.stopPropagation();
                onCancel();
              }}
              className="h-10 rounded-2xl text-sm font-semibold"
            >
              Keep item
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={(e) => {
                e.stopPropagation();
                if (item) onConfirm(item);
              }}
              className="h-10 gap-1.5 rounded-2xl text-sm font-semibold"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Toss out</span>
            </Button>
          </div>
        </AlertDialogPrimitive.Content>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  );
}
