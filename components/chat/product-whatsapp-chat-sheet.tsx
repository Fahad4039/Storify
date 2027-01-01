"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  CheckCheck,
  Loader2,
  MessageCircle,
  Package,
  Plus,
  Search,
  Store,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import { AppImage } from "@/components/ui/app-image";
import { useAppSettings } from "@/providers/app-settings-provider";
import { useCurrency } from "@/providers/currency-provider";
import { cn } from "@/lib/utils";

interface ProductChatContext {
  id?: string;
  name?: string;
  vendorId?: string;
  vendorName?: string;
  vendorSlug?: string;
  vendorLogo?: string;
  vendorVerified?: boolean;
  variantId?: string;
  variantName?: string;
  image?: string;
  priceLabel?: string;
}

interface ProductWhatsAppChatSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locale: string;
  product?: ProductChatContext;
}

interface ChatMessageItem {
  id: string;
  sender: "user" | "store";
  body: string;
  createdAt: string;
}

interface ChatThreadItem {
  id: string;
  vendorId?: string;
  vendorName: string;
  vendorSlug?: string;
  vendorLogo?: string;
  vendorVerified: boolean;
  productId?: string;
  productName: string;
  productImage?: string;
  productPriceLabel?: string;
  messages: ChatMessageItem[];
  updatedAt: string;
}

interface VendorOption {
  _id: string;
  storeName: string;
  slug: string;
  logo?: string | null;
  verified: boolean;
}

interface VendorProductOption {
  _id: string;
  name: string;
  slug?: string;
  price?: number;
  image?: string;
  images?: string[];
}

type SheetView = "chat" | "chats" | "new-vendor" | "new-product";

const STORAGE_THREADS_KEY = "storify:whatsapp-chat-threads:v1";
const STORAGE_FOLLOWED_KEY = "storify:whatsapp-followed-vendors:v1";

const THREE_SELECTABLE_QUESTIONS = [
  {
    id: "availability",
    label: "Is this product in stock and ready to ship?",
    reply: (productName: string, storeName: string) =>
      `Hi! Yes, "${productName}" is currently active at ${storeName}. Orders placed today are packed and dispatched quickly.`,
  },
  {
    id: "delivery",
    label: "How fast is delivery and what is the return policy?",
    reply: (_productName: string, storeName: string) =>
      `${storeName} ships with tracked delivery right to your doorstep, and eligible items include hassle-free return support after delivery.`,
  },
  {
    id: "details",
    label: "Can you confirm quality, warranty, and exact specs?",
    reply: (productName: string) =>
      `Every unit of "${productName}" is checked before dispatch and matches the specifications listed on the product page.`,
  },
] as const;

function formatClock(iso?: string) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function threadKeyFor(vendorSlugOrName: string, productIdOrName: string) {
  return `${vendorSlugOrName.toLowerCase().trim()}::${productIdOrName.toLowerCase().trim()}`;
}

function readStoredThreads(): ChatThreadItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_THREADS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as ChatThreadItem[]) : [];
  } catch {
    return [];
  }
}

function writeStoredThreads(threads: ChatThreadItem[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_THREADS_KEY,
      JSON.stringify(threads.slice(0, 30)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function readFollowedSet(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(STORAGE_FOLLOWED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? (parsed as string[]) : []);
  } catch {
    return new Set();
  }
}

function writeFollowedSet(set: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_FOLLOWED_KEY, JSON.stringify([...set]));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * WhatsApp-Style Product & Store Chat Popup (Storify v1.0.0):
 * - Zero verification / login barrier: starts chatting immediately.
 * - Chat Header: Back button -> Store DP -> Store name (small font) + Verified (green) / New store (yellow) -> Follow/Following button.
 * - Chat Body: Only 3 selectable quick-question options (clean instant Q&A).
 * - Back Button -> Half-screen WhatsApp Chats List showing My Store Name, existing chats or "No chats yet", and `+` box icon for New Chat.
 * - `+` New Chat -> All Vendors list -> Select Product -> Instant Chat!
 */
export function ProductWhatsAppChatSheet({
  open,
  onOpenChange,
  product,
}: ProductWhatsAppChatSheetProps) {
  const { settings } = useAppSettings();
  const { formatPrice } = useCurrency();
  const myStoreName = settings?.storeName?.trim() || "Storify";

  const [view, setView] = useState<SheetView>("chat");
  const [threads, setThreads] = useState<ChatThreadItem[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [followedVendors, setFollowedVendors] = useState<Set<string>>(new Set());
  const [followBusy, setFollowBusy] = useState(false);

  // New Chat flow state
  const [vendors, setVendors] = useState<VendorOption[]>([]);
  const [vendorsLoading, setVendorsLoading] = useState(false);
  const [vendorSearch, setVendorSearch] = useState("");
  const [selectedVendor, setSelectedVendor] = useState<VendorOption | null>(null);
  const [vendorProducts, setVendorProducts] = useState<VendorProductOption[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Load saved threads & followed stores on mount
  useEffect(() => {
    setThreads(readStoredThreads());
    setFollowedVendors(readFollowedSet());
  }, []);

  // Build or select the current product's chat thread whenever popup opens
  const openThreadForContext = useCallback(
    (ctx: {
      vendorId?: string;
      vendorName: string;
      vendorSlug?: string;
      vendorLogo?: string;
      vendorVerified: boolean;
      productId?: string;
      productName: string;
      productImage?: string;
      productPriceLabel?: string;
    }) => {
      const key = threadKeyFor(
        ctx.vendorSlug || ctx.vendorName || myStoreName,
        ctx.productId || ctx.productName || "product",
      );

      setThreads((prev) => {
        const existing = prev.find((t) => t.id === key);
        if (existing) {
          return prev;
        }
        const now = new Date().toISOString();
        const created: ChatThreadItem = {
          id: key,
          vendorId: ctx.vendorId,
          vendorName: ctx.vendorName || myStoreName,
          vendorSlug: ctx.vendorSlug,
          vendorLogo: ctx.vendorLogo,
          vendorVerified: ctx.vendorVerified,
          productId: ctx.productId,
          productName: ctx.productName || "Product",
          productImage: ctx.productImage,
          productPriceLabel: ctx.productPriceLabel,
          messages: [
            {
              id: `welcome-${Date.now()}`,
              sender: "store",
              body: `Welcome to ${ctx.vendorName || myStoreName}! Tap one of the 3 quick questions below to ask about "${ctx.productName || "this product"}".`,
              createdAt: now,
            },
          ],
          updatedAt: now,
        };
        const next = [created, ...prev];
        writeStoredThreads(next);
        return next;
      });
      setActiveThreadId(key);
      setView("chat");
    },
    [myStoreName],
  );

  useEffect(() => {
    if (!open) return;
    if (product?.name) {
      openThreadForContext({
        vendorId: product.vendorId,
        vendorName: product.vendorName || myStoreName,
        vendorSlug: product.vendorSlug,
        vendorLogo: product.vendorLogo,
        vendorVerified: Boolean(product.vendorVerified),
        productId: product.id,
        productName: product.name,
        productImage: product.image,
        productPriceLabel: product.priceLabel,
      });
    } else {
      setView("chats");
    }
  }, [open, product, myStoreName, openThreadForContext]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? null,
    [threads, activeThreadId],
  );

  // Scroll to bottom when new message arrives
  useEffect(() => {
    if (view === "chat") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeThread?.messages.length, view]);

  // Fetch all vendors when entering New Chat -> Vendor List
  const loadVendors = useCallback(async () => {
    setVendorsLoading(true);
    try {
      const res = await fetch("/api/vendors?limit=100", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json().catch(() => null);
        const list = Array.isArray(json?.data?.vendors)
          ? (json.data.vendors as VendorOption[])
          : [];
        setVendors(list);
      } else {
        setVendors([]);
      }
    } catch {
      setVendors([]);
    } finally {
      setVendorsLoading(false);
    }
  }, []);

  // Fetch selected vendor's products
  const loadVendorProducts = useCallback(async (vendor: VendorOption) => {
    setSelectedVendor(vendor);
    setView("new-product");
    setProductsLoading(true);
    try {
      const res = await fetch(
        `/api/products?vendor=${encodeURIComponent(vendor.slug)}&limit=50&cardFieldsOnly=true`,
        { cache: "no-store" },
      );
      if (res.ok) {
        const json = await res.json().catch(() => null);
        const list = Array.isArray(json?.data)
          ? (json.data as VendorProductOption[])
          : [];
        setVendorProducts(list);
      } else {
        setVendorProducts([]);
      }
    } catch {
      setVendorProducts([]);
    } finally {
      setProductsLoading(false);
    }
  }, []);

  const handleSelectQuestion = (q: (typeof THREE_SELECTABLE_QUESTIONS)[number]) => {
    if (!activeThread) return;
    const now = new Date().toISOString();
    const userMsg: ChatMessageItem = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: "user",
      body: q.label,
      createdAt: now,
    };
    const replyMsg: ChatMessageItem = {
      id: `s-${Date.now() + 1}-${Math.random().toString(36).slice(2, 6)}`,
      sender: "store",
      body: q.reply(activeThread.productName, activeThread.vendorName),
      createdAt: new Date(Date.now() + 450).toISOString(),
    };

    setThreads((prev) => {
      const next = prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              messages: [...t.messages, userMsg, replyMsg],
              updatedAt: replyMsg.createdAt,
            }
          : t,
      );
      next.sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
      writeStoredThreads(next);
      return next;
    });

    // Silently sync to backend chat API when shopper has a session (never blocks or forces verification)
    if (activeThread.vendorId) {
      void fetch("/api/chat/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorId: activeThread.vendorId,
          productId: activeThread.productId,
          initialMessage: q.label,
        }),
      }).catch(() => {
        // Guest or offline: local instant chat already works cleanly
      });
    }
  };

  const activeFollowKey = activeThread
    ? (activeThread.vendorSlug || activeThread.vendorName).toLowerCase()
    : "";
  const isFollowingActive = activeFollowKey ? followedVendors.has(activeFollowKey) : false;

  const handleToggleFollow = async () => {
    if (!activeThread || followBusy) return;
    const key = activeFollowKey;
    const nextFollowing = !isFollowingActive;

    setFollowedVendors((prev) => {
      const copy = new Set(prev);
      if (nextFollowing) copy.add(key);
      else copy.delete(key);
      writeFollowedSet(copy);
      return copy;
    });

    if (activeThread.vendorSlug) {
      setFollowBusy(true);
      try {
        await fetch(`/api/vendors/${encodeURIComponent(activeThread.vendorSlug)}/follow`, {
          method: nextFollowing ? "POST" : "DELETE",
        });
      } catch {
        // Local follow state remains responsive without forcing sign-in
      } finally {
        setFollowBusy(false);
      }
    }
  };

  const filteredVendors = useMemo(() => {
    const q = vendorSearch.trim().toLowerCase();
    if (!q) return vendors;
    return vendors.filter((v) => v.storeName.toLowerCase().includes(q));
  }, [vendors, vendorSearch]);

  // Only show threads where user has actually sent at least one message OR include started threads
  const startedChats = useMemo(
    () => threads.filter((t) => t.messages.some((m) => m.sender === "user")),
    [threads],
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto flex h-[66dvh] max-h-[580px] w-full max-w-lg flex-col gap-0 overflow-hidden rounded-t-3xl border-t border-white/25 bg-background/75 p-0 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-zinc-950/75 [&>button]:hidden"
      >
        <SheetTitle className="sr-only">
          {view === "chat" && activeThread
            ? `Chat with ${activeThread.vendorName}`
            : `${myStoreName} Chats`}
        </SheetTitle>

        {/* ===================== VIEW 1: ACTIVE WHATSAPP CHAT ===================== */}
        {view === "chat" && activeThread ? (
          <>
            {/* WhatsApp-style Header: Back -> Store DP -> Store Name (small) + Verified/New Store -> Follow -> Close */}
            <div className="flex shrink-0 items-center gap-2.5 border-b border-border/40 bg-background/40 px-3.5 py-3 text-foreground backdrop-blur-xl dark:border-white/10 dark:bg-white/[0.04]">
              <button
                type="button"
                onClick={() => setView("chats")}
                aria-label="Back to chats"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-foreground/85 transition hover:bg-foreground/10 active:scale-95"
              >
                <ArrowLeft className="h-4.5 w-4.5" />
              </button>

              {/* Store DP */}
              <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full bg-foreground/10 ring-1 ring-border/60">
                {activeThread.vendorLogo ? (
                  <AppImage
                    src={activeThread.vendorLogo}
                    alt={activeThread.vendorName}
                    width={36}
                    height={36}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-xs font-bold text-foreground">
                    {activeThread.vendorName.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>

              {/* Store Name (small font) + Verified (Green) or New Store (Yellow Warning) */}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold leading-tight text-foreground">
                  {activeThread.vendorName}
                </p>
                {activeThread.vendorVerified ? (
                  <span className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400">
                    <BadgeCheck className="h-3 w-3 shrink-0" />
                    <span>Verified</span>
                  </span>
                ) : (
                  <span className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-semibold text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                    <span>New store</span>
                  </span>
                )}
              </div>

              {/* Follow / Following Pill */}
              <button
                type="button"
                onClick={() => void handleToggleFollow()}
                disabled={followBusy}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition active:scale-95",
                  isFollowingActive
                    ? "border border-border/60 bg-background/60 text-foreground"
                    : "bg-black text-white hover:bg-black/90 dark:bg-white dark:text-black dark:hover:bg-white/90",
                )}
              >
                {isFollowingActive ? (
                  <>
                    <UserCheck className="h-3 w-3 shrink-0" />
                    <span>Following</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-3 w-3 shrink-0" />
                    <span>Follow</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Close chat"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-foreground/75 transition hover:bg-foreground/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Product Context Strip */}
            <div className="flex shrink-0 items-center gap-2.5 border-b border-border/35 bg-transparent px-3.5 py-2 dark:border-white/10">
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-muted">
                {activeThread.productImage ? (
                  <AppImage
                    src={activeThread.productImage}
                    alt={activeThread.productName}
                    width={36}
                    height={36}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-muted-foreground">
                    <Package className="h-4 w-4" />
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-foreground">
                  {activeThread.productName}
                </p>
                {activeThread.productPriceLabel ? (
                  <p className="text-[11px] font-bold text-foreground">
                    {activeThread.productPriceLabel}
                  </p>
                ) : null}
              </div>
            </div>

            {/* WhatsApp Chat Wallpaper & Bubbles */}
            <div className="flex-1 space-y-2.5 overflow-y-auto bg-transparent px-3.5 py-3">
              {activeThread.messages.map((msg) => {
                const isUser = msg.sender === "user";
                return (
                  <div
                    key={msg.id}
                    className={cn("flex", isUser ? "justify-end" : "justify-start")}
                  >
                    <div
                      className={cn(
                        "max-w-[84%] rounded-2xl px-3 py-2 text-[12.5px] leading-snug shadow-xs",
                        isUser
                          ? "rounded-2xl rounded-tr-sm bg-emerald-500/90 text-white shadow-sm backdrop-blur-md dark:bg-emerald-600/85"
                          : "rounded-2xl rounded-tl-sm border border-border/50 bg-background/75 text-foreground shadow-xs backdrop-blur-md dark:border-white/10 dark:bg-white/10",
                      )}
                    >
                      <p>{msg.body}</p>
                      <div className="mt-1 flex items-center justify-end gap-1 text-[9.5px] opacity-65">
                        <span>{formatClock(msg.createdAt)}</span>
                        {isUser ? <CheckCheck className="h-3 w-3 text-sky-500" /> : null}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Bottom Selectable Questions ONLY (3 options, no verification!) */}
            <div className="shrink-0 border-t border-border/40 bg-background/45 px-3 py-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl dark:border-white/10 dark:bg-white/[0.03]">
              <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                Ask about this product
              </p>
              <div className="flex flex-col gap-1.5">
                {THREE_SELECTABLE_QUESTIONS.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => handleSelectQuestion(q)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.07] px-3 py-2 text-left text-[12px] font-semibold text-foreground transition hover:bg-emerald-500/15 active:scale-[0.99]"
                  >
                    <span className="line-clamp-1">{q.label}</span>
                    <MessageCircle className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : view === "chats" ? (
          /* ===================== VIEW 2: HALF-SCREEN WHATSAPP CHATS LIST ===================== */
          <div className="relative flex h-full flex-col">
            <div className="flex shrink-0 items-center justify-between border-b border-border/40 bg-background/45 px-4 py-3 text-foreground backdrop-blur-xl dark:border-white/10 dark:bg-white/[0.04]">
              <div className="min-w-0">
                <p className="truncate text-[15px] font-extrabold tracking-tight">
                  {myStoreName}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Chats &amp; Store Messages
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Close"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-foreground/80 transition hover:bg-foreground/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-2">
              {startedChats.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                    <MessageCircle className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-bold text-foreground">No chats yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Tap the + button below to pick any store and product to start chatting right away.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border/40">
                  {startedChats.map((thread) => {
                    const lastMsg = thread.messages[thread.messages.length - 1];
                    return (
                      <button
                        key={thread.id}
                        type="button"
                        onClick={() => {
                          setActiveThreadId(thread.id);
                          setView("chat");
                        }}
                        className="flex w-full items-center gap-3 py-3 text-left transition hover:bg-muted/40 active:bg-muted/60"
                      >
                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full bg-muted">
                          {thread.vendorLogo ? (
                            <AppImage
                              src={thread.vendorLogo}
                              alt={thread.vendorName}
                              width={44}
                              height={44}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center bg-emerald-600/15 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                              {thread.vendorName.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-[13px] font-bold text-foreground">
                              {thread.productName}
                            </p>
                            <span className="shrink-0 text-[10px] text-muted-foreground">
                              {formatClock(thread.updatedAt)}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <span className="truncate text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                              {thread.vendorName}
                            </span>
                            {thread.vendorVerified ? (
                              <BadgeCheck className="h-3 w-3 shrink-0 text-emerald-500" />
                            ) : (
                              <AlertTriangle className="h-3 w-3 shrink-0 text-amber-500" />
                            )}
                          </div>
                          {lastMsg ? (
                            <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
                              {lastMsg.body}
                            </p>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* WhatsApp-style Floating `+` Box Icon for New Chat */}
            <button
              type="button"
              onClick={() => {
                setVendorSearch("");
                setView("new-vendor");
                void loadVendors();
              }}
              aria-label="Start new chat with any store"
              className="absolute bottom-4 right-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#25D366] text-white shadow-lg transition hover:bg-[#20bd5a] active:scale-95"
            >
              <Plus className="h-6 w-6 stroke-[2.5]" />
            </button>
          </div>
        ) : view === "new-vendor" ? (
          /* ===================== VIEW 3A: NEW CHAT — SELECT ANY VENDOR ===================== */
          <div className="flex h-full flex-col">
            <div className="flex shrink-0 items-center gap-2 border-b border-border/50 bg-[#075E54] px-3 py-2.5 text-white dark:bg-[#111B21]">
              <button
                type="button"
                onClick={() => setView("chats")}
                aria-label="Back to chats"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white/90 hover:bg-white/10"
              >
                <ArrowLeft className="h-4.5 w-4.5" />
              </button>
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-bold">New Chat — Select Store</p>
                <p className="text-[10.5px] text-white/75">Choose any vendor to ask about a product</p>
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Close"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white/85 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="shrink-0 border-b border-border/40 px-3 py-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={vendorSearch}
                  onChange={(e) => setVendorSearch(e.target.value)}
                  placeholder="Search stores..."
                  className="h-9 w-full rounded-full border border-border/60 bg-muted/40 pl-8 pr-3 text-xs outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-2">
              {vendorsLoading ? (
                <div className="flex h-40 items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
                </div>
              ) : filteredVendors.length === 0 ? (
                <div className="flex h-40 flex-col items-center justify-center text-center">
                  <Store className="mb-2 h-6 w-6 text-muted-foreground" />
                  <p className="text-xs font-semibold text-muted-foreground">No stores found</p>
                </div>
              ) : (
                <div className="divide-y divide-border/40">
                  {filteredVendors.map((v) => (
                    <button
                      key={v._id}
                      type="button"
                      onClick={() => void loadVendorProducts(v)}
                      className="flex w-full items-center gap-3 py-2.5 text-left transition hover:bg-muted/40 active:bg-muted/60"
                    >
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-muted">
                        {v.logo ? (
                          <AppImage
                            src={v.logo}
                            alt={v.storeName}
                            width={40}
                            height={40}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center bg-emerald-600/15 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                            {v.storeName.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-foreground">
                          {v.storeName}
                        </p>
                        {v.verified ? (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400">
                            <BadgeCheck className="h-3 w-3" />
                            <span>Verified</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-amber-600 dark:text-amber-400">
                            <AlertTriangle className="h-3 w-3" />
                            <span>New store</span>
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ===================== VIEW 3B: NEW CHAT — SELECT PRODUCT FROM VENDOR ===================== */
          <div className="flex h-full flex-col">
            <div className="flex shrink-0 items-center gap-2 border-b border-border/50 bg-[#075E54] px-3 py-2.5 text-white dark:bg-[#111B21]">
              <button
                type="button"
                onClick={() => setView("new-vendor")}
                aria-label="Back to stores"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white/90 hover:bg-white/10"
              >
                <ArrowLeft className="h-4.5 w-4.5" />
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-bold">
                  {selectedVendor?.storeName || "Select Product"}
                </p>
                <p className="text-[10.5px] text-white/75">
                  Select a product to start chatting
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Close"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white/85 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-2">
              {productsLoading ? (
                <div className="flex h-40 items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
                </div>
              ) : vendorProducts.length === 0 ? (
                <div className="flex h-40 flex-col items-center justify-center text-center">
                  <Package className="mb-2 h-6 w-6 text-muted-foreground" />
                  <p className="text-xs font-semibold text-muted-foreground">
                    No products found in this store
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border/40">
                  {vendorProducts.map((item) => {
                    const img = item.image || item.images?.[0];
                    const priceLabel =
                      typeof item.price === "number" ? formatPrice(item.price) : undefined;
                    return (
                      <button
                        key={item._id}
                        type="button"
                        onClick={() => {
                          if (!selectedVendor) return;
                          openThreadForContext({
                            vendorId: selectedVendor._id,
                            vendorName: selectedVendor.storeName,
                            vendorSlug: selectedVendor.slug,
                            vendorLogo: selectedVendor.logo || undefined,
                            vendorVerified: selectedVendor.verified,
                            productId: item._id,
                            productName: item.name,
                            productImage: img,
                            productPriceLabel: priceLabel,
                          });
                        }}
                        className="flex w-full items-center gap-3 py-2.5 text-left transition hover:bg-muted/40 active:bg-muted/60"
                      >
                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-muted">
                          {img ? (
                            <AppImage
                              src={img}
                              alt={item.name}
                              width={44}
                              height={44}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-muted-foreground">
                              <Package className="h-4 w-4" />
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-bold text-foreground">
                            {item.name}
                          </p>
                          {priceLabel ? (
                            <p className="mt-0.5 text-xs font-semibold text-primary">
                              {priceLabel}
                            </p>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
