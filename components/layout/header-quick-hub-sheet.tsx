"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  CheckCheck,
  Heart,
  Loader2,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import Link from "@/components/language/link";
import { AppImage } from "@/components/ui/app-image";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useWishlist } from "@/hooks/use-wishlist";
import { useCartActions } from "@/hooks/use-cart";
import { useCurrency } from "@/providers/currency-provider";
import { cn } from "@/lib/utils";

export type QuickHubTab = "notifications" | "wishlist";

interface NotificationRow {
  _id: string;
  title: string;
  message: string;
  read: boolean;
  link?: string;
  createdAt: string;
}

interface WishlistProductRow {
  _id: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice?: number;
  images?: string[];
  image?: string;
}

interface HeaderQuickHubSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab: QuickHubTab;
  locale: string;
  onNotificationsChanged?: (unreadCount: number) => void;
}

/**
 * Real-time Notifications & Wishlist popup opened exclusively from Header Box 3.
 * Supports viewing and modifying notifications (mark read, mark all read, delete)
 * and wishlist items (add to cart, remove) without navigating away.
 */
export function HeaderQuickHubSheet({
  open,
  onOpenChange,
  initialTab,
  onNotificationsChanged,
}: HeaderQuickHubSheetProps) {
  const [activeTab, setActiveTab] = useState<QuickHubTab>(initialTab);
  const { removeFromWishlist } = useWishlist();
  const { addItem } = useCartActions();
  const { formatPrice } = useCurrency();

  // Notifications state
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifBusyId, setNotifBusyId] = useState<string | null>(null);

  // Wishlist state
  const [wishlistItems, setWishlistItems] = useState<WishlistProductRow[]>([]);
  const [wishLoading, setWishLoading] = useState(false);
  const [wishBusyId, setWishBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  const fetchNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      const res = await fetch("/api/notifications?limit=25", { cache: "no-store" });
      if (!res.ok) {
        setNotifications([]);
        return;
      }
      const json = await res.json().catch(() => null);
      const list: NotificationRow[] = Array.isArray(json?.data?.notifications)
        ? json.data.notifications
        : Array.isArray(json?.notifications)
          ? json.notifications
          : [];
      setNotifications(list);
      const unread = list.filter((n) => !n.read).length;
      onNotificationsChanged?.(unread);
    } catch {
      setNotifications([]);
    } finally {
      setNotifLoading(false);
    }
  }, [onNotificationsChanged]);

  const fetchWishlist = useCallback(async () => {
    setWishLoading(true);
    try {
      const res = await fetch("/api/wishlist", { cache: "no-store" });
      if (!res.ok) {
        setWishlistItems([]);
        return;
      }
      const json = await res.json().catch(() => null);
      const raw =
        json?.data?.items ??
        json?.data?.wishlist ??
        json?.items ??
        json?.wishlist ??
        [];
      const mapped: WishlistProductRow[] = Array.isArray(raw)
        ? raw
            .map((entry: Record<string, unknown>) => {
              const p =
                (entry.product as Record<string, unknown> | undefined) ??
                (entry.productId && typeof entry.productId === "object"
                  ? (entry.productId as Record<string, unknown>)
                  : entry);
              if (!p || !p._id) return null;
              const imgs = Array.isArray(p.images) ? (p.images as string[]) : [];
              return {
                _id: String(p._id),
                name: String(p.name || "Product"),
                slug: String(p.slug || ""),
                price: Number(p.price ?? 0),
                compareAtPrice:
                  typeof p.compareAtPrice === "number" ? p.compareAtPrice : undefined,
                images: imgs,
                image: typeof p.image === "string" ? p.image : imgs[0],
              };
            })
            .filter((x): x is WishlistProductRow => Boolean(x))
        : [];
      setWishlistItems(mapped);
    } catch {
      setWishlistItems([]);
    } finally {
      setWishLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    if (activeTab === "notifications") {
      void fetchNotifications();
    } else {
      void fetchWishlist();
    }
  }, [open, activeTab, fetchNotifications, fetchWishlist]);

  const markRead = async (id: string) => {
    setNotifBusyId(id);
    try {
      const res = await fetch(`/api/notifications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ read: true }),
      });
      if (res.ok) {
        setNotifications((prev) => {
          const next = prev.map((n) => (n._id === id ? { ...n, read: true } : n));
          onNotificationsChanged?.(next.filter((n) => !n.read).length);
          return next;
        });
      }
    } finally {
      setNotifBusyId(null);
    }
  };

  const markAllRead = async () => {
    setNotifBusyId("__all__");
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        onNotificationsChanged?.(0);
        toast.success("All notifications marked as read");
      }
    } finally {
      setNotifBusyId(null);
    }
  };

  const deleteNotification = async (id: string) => {
    setNotifBusyId(id);
    try {
      const res = await fetch(`/api/notifications/${id}`, { method: "DELETE" });
      if (res.ok) {
        setNotifications((prev) => {
          const next = prev.filter((n) => n._id !== id);
          onNotificationsChanged?.(next.filter((n) => !n.read).length);
          return next;
        });
      }
    } finally {
      setNotifBusyId(null);
    }
  };

  const handleRemoveWishlist = async (productId: string) => {
    setWishBusyId(productId);
    try {
      const ok = await removeFromWishlist(productId);
      if (ok) {
        setWishlistItems((prev) => prev.filter((item) => item._id !== productId));
        toast.success("Removed from wishlist");
      }
    } finally {
      setWishBusyId(null);
    }
  };

  const handleAddToCartFromWishlist = async (item: WishlistProductRow) => {
    setWishBusyId(item._id);
    try {
      await addItem({
        productId: item._id,
        name: item.name,
        price: item.price,
        image: item.image,
        quantity: 1,
      });
      toast.success("Added to cart");
    } catch {
      toast.error("Could not add item to cart");
    } finally {
      setWishBusyId(null);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full max-w-md flex-col border-l border-border/60 bg-background/95 p-0 backdrop-blur-xl"
      >
        <SheetHeader className="border-b border-border/60 px-5 py-4">
          <div className="flex items-center justify-between gap-2 pr-7">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-foreground/[0.06] text-foreground">
                {activeTab === "notifications" ? (
                  <Bell className="h-4 w-4" />
                ) : (
                  <Heart className="h-4 w-4 text-rose-500" />
                )}
              </span>
              <SheetTitle className="text-base font-bold tracking-tight text-foreground">
                {activeTab === "notifications" ? "Notifications" : "Wishlist"}
              </SheetTitle>
              {activeTab === "notifications" && unreadCount > 0 ? (
                <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              ) : null}
              {activeTab === "wishlist" && wishlistItems.length > 0 ? (
                <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                  {wishlistItems.length}
                </span>
              ) : null}
            </div>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          {activeTab === "notifications" ? (
            <div className="space-y-3">
              {unreadCount > 0 ? (
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={notifBusyId === "__all__"}
                    onClick={() => void markAllRead()}
                    className="h-7 gap-1.5 text-xs"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </Button>
                </div>
              ) : null}

              {notifLoading ? (
                <div className="flex items-center justify-center py-12 text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              ) : notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-14 text-center">
                  <Bell className="mb-2.5 h-8 w-8 text-muted-foreground/45" />
                  <p className="text-sm font-medium text-foreground">No notifications yet</p>
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n._id}
                    className={cn(
                      "rounded-2xl border p-3.5 transition-colors",
                      n.read
                        ? "border-border/50 bg-background/60"
                        : "border-foreground/20 bg-foreground/[0.04]",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground">{n.title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                          {n.message}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={notifBusyId === n._id}
                        onClick={() => void deleteNotification(n._id)}
                        className="rounded-lg p-1 text-muted-foreground transition hover:bg-muted hover:text-destructive"
                        aria-label="Delete notification"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(n.createdAt).toLocaleDateString()}
                      </span>
                      <div className="flex items-center gap-2">
                        {!n.read ? (
                          <button
                            type="button"
                            disabled={notifBusyId === n._id}
                            onClick={() => void markRead(n._id)}
                            className="text-[11px] font-semibold text-foreground underline-offset-2 hover:underline"
                          >
                            Mark read
                          </button>
                        ) : null}
                        {n.link ? (
                          <Link
                            href={n.link}
                            onClick={() => onOpenChange(false)}
                            className="text-[11px] font-semibold text-primary hover:underline"
                          >
                            View
                          </Link>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {wishLoading ? (
                <div className="flex items-center justify-center py-12 text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              ) : wishlistItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-14 text-center">
                  <Heart className="mb-2.5 h-8 w-8 text-muted-foreground/45" />
                  <p className="text-sm font-medium text-foreground">Your wishlist is empty</p>
                </div>
              ) : (
                wishlistItems.map((item) => (
                  <div
                    key={item._id}
                    className="flex items-center gap-3 rounded-2xl border border-border/60 bg-background/75 p-3"
                  >
                    <Link
                      href={item.slug ? `/products/${item.slug}` : "/products"}
                      onClick={() => onOpenChange(false)}
                      className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-border/50 bg-muted/30"
                    >
                      {item.image ? (
                        <AppImage
                          src={item.image}
                          alt={item.name}
                          fill
                          sizes="64px"
                          className="object-contain p-1"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                          <Heart className="h-4 w-4" />
                        </div>
                      )}
                    </Link>

                    <div className="min-w-0 flex-1">
                      <Link
                        href={item.slug ? `/products/${item.slug}` : "/products"}
                        onClick={() => onOpenChange(false)}
                        className="line-clamp-1 text-sm font-semibold text-foreground hover:underline"
                      >
                        {item.name}
                      </Link>
                      <div className="mt-0.5 flex items-baseline gap-1.5">
                        <span className="text-sm font-bold text-foreground tabular-nums">
                          {formatPrice(item.price)}
                        </span>
                        {item.compareAtPrice && item.compareAtPrice > item.price ? (
                          <span className="text-xs text-muted-foreground line-through tabular-nums">
                            {formatPrice(item.compareAtPrice)}
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={wishBusyId === item._id}
                          onClick={() => void handleAddToCartFromWishlist(item)}
                          className="h-7 gap-1 rounded-full px-2.5 text-[11px] font-semibold"
                        >
                          <ShoppingCart className="h-3 w-3" />
                          Add to cart
                        </Button>
                        <button
                          type="button"
                          disabled={wishBusyId === item._id}
                          onClick={() => void handleRemoveWishlist(item._id)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                          aria-label="Remove from wishlist"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function NotificationsPopupSheet({
  open,
  onOpenChange,
  locale,
  onNotificationsChanged,
}: Omit<HeaderQuickHubSheetProps, "initialTab">) {
  return (
    <HeaderQuickHubSheet
      open={open}
      onOpenChange={onOpenChange}
      initialTab="notifications"
      locale={locale}
      onNotificationsChanged={onNotificationsChanged}
    />
  );
}

export function WishlistPopupSheet({
  open,
  onOpenChange,
  locale,
}: Omit<HeaderQuickHubSheetProps, "initialTab" | "onNotificationsChanged">) {
  return (
    <HeaderQuickHubSheet
      open={open}
      onOpenChange={onOpenChange}
      initialTab="wishlist"
      locale={locale}
    />
  );
}
