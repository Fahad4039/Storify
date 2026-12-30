"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCheck,
  Loader2,
  MessageCircle,
  Send,
  Store,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useRouter } from "@/hooks/use-locale-navigation";
import { toast } from "@/components/ui/toast-notification";
import { cn } from "@/lib/utils";

interface ConversationListItem {
  id: string;
  _id?: string;
  subject?: string;
  storeName?: string;
  vendorName?: string;
  participantName?: string;
  lastMessagePreview?: string;
  lastMessageAt?: string;
  unreadCount?: number;
}

interface ChatMessageItem {
  id: string;
  _id?: string;
  body?: string;
  message?: string;
  text?: string;
  senderRole?: string;
  isMine?: boolean;
  createdAt?: string;
}

export interface ProductWhatsAppChatSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locale: string;
  product?: {
    id?: string;
    name?: string;
    vendorId?: string;
    vendorName?: string;
    variantId?: string;
    variantName?: string;
  };
}

const QUICK_PROMPTS = [
  "Is this item currently in stock?",
  "How long does delivery take?",
  "Can you share more product details?",
];

function formatShortTime(value?: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/**
 * WhatsApp-Style All-Stores Chat Drawer for Product Page (Storify v3.5.4).
 * - Green icon matching the product page chat trigger (never primary color).
 * - Lists ALL customer store conversations so shoppers can open and reply to any store right inside the popup.
 * - Supports starting a live conversation about the current product immediately without leaving the page.
 */
export function ProductWhatsAppChatSheet({
  open,
  onOpenChange,
  locale,
  product,
}: ProductWhatsAppChatSheetProps) {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();

  const [view, setView] = useState<"compose" | "chats" | "thread">("compose");
  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  const [activeConv, setActiveConv] = useState<ConversationListItem | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = useCallback(async () => {
    if (!user) return;
    setLoadingList(true);
    try {
      const res = await fetch("/api/chat/conversations?limit=30", {
        credentials: "same-origin",
      });
      if (!res.ok) return;
      const json = await res.json().catch(() => null);
      const rawList =
        json?.data?.conversations ??
        json?.data?.items ??
        (Array.isArray(json?.data) ? json.data : []);
      const normalized: ConversationListItem[] = Array.isArray(rawList)
        ? rawList.map((c: Record<string, unknown>) => ({
            id: String(c.id || c._id || ""),
            subject: typeof c.subject === "string" ? c.subject : undefined,
            storeName:
              typeof c.vendorName === "string"
                ? c.vendorName
                : typeof c.storeName === "string"
                  ? c.storeName
                  : typeof c.counterpartName === "string"
                    ? c.counterpartName
                    : undefined,
            lastMessagePreview:
              typeof c.lastMessagePreview === "string"
                ? c.lastMessagePreview
                : typeof c.lastMessage === "string"
                  ? c.lastMessage
                  : undefined,
            lastMessageAt:
              typeof c.lastMessageAt === "string"
                ? c.lastMessageAt
                : typeof c.updatedAt === "string"
                  ? c.updatedAt
                  : undefined,
            unreadCount: Number(c.unreadCount || 0),
          }))
        : [];
      setConversations(normalized.filter((c) => c.id));
    } catch {
      // Keep current list on transient network error
    } finally {
      setLoadingList(false);
    }
  }, [user]);

  const loadMessages = useCallback(async (conversationId: string) => {
    setLoadingMessages(true);
    try {
      const res = await fetch(
        `/api/chat/conversations/${encodeURIComponent(conversationId)}/messages?limit=40`,
        { credentials: "same-origin" },
      );
      if (!res.ok) return;
      const json = await res.json().catch(() => null);
      const rawMsgs =
        json?.data?.messages ??
        json?.data?.items ??
        (Array.isArray(json?.data) ? json.data : []);
      const normalized: ChatMessageItem[] = Array.isArray(rawMsgs)
        ? rawMsgs.map((m: Record<string, unknown>) => {
            const senderId = String(m.senderId || m.authorId || "");
            const senderRole = String(m.senderRole || m.authorRole || "").toLowerCase();
            return {
              id: String(m.id || m._id || Math.random()),
              body: String(m.body || m.message || m.text || ""),
              senderRole,
              isMine:
                Boolean(m.isMine) ||
                senderRole === "customer" ||
                senderRole === "user" ||
                (Boolean(user?.id) && senderId === String(user?.id)),
              createdAt: typeof m.createdAt === "string" ? m.createdAt : undefined,
            };
          })
        : [];
      setMessages(normalized);
      window.setTimeout(() => {
        scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    } catch {
      // Ignore transient load errors
    } finally {
      setLoadingMessages(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!open) return;
    if (user) {
      void loadConversations();
    }
  }, [open, user, loadConversations]);

  const openThread = (conv: ConversationListItem) => {
    setActiveConv(conv);
    setView("thread");
    void loadMessages(conv.id);
  };

  const handleStartProductChat = async (prefill?: string) => {
    const text = (prefill ?? draft).trim();
    if (!user) {
      onOpenChange(false);
      router.push(`/${locale}/login?redirect=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    if (!text && !product?.id) return;
    setSending(true);
    try {
      const res = await fetch("/api/chat/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          message: text || `Hi, I have a question about ${product?.name || "this product"}.`,
          productId: product?.id || undefined,
          vendorId: product?.vendorId || undefined,
          variantId: product?.variantId || undefined,
          variantName: product?.variantName || undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Could not start chat");
      }
      setDraft("");
      const convObj = json?.data?.conversation ?? json?.data;
      const newId = String(convObj?.id || convObj?._id || "");
      await loadConversations();
      if (newId) {
        const nextConv: ConversationListItem = {
          id: newId,
          storeName:
            product?.vendorName ||
            convObj?.vendorName ||
            convObj?.subject ||
            "Store Chat",
          subject: product?.name || convObj?.subject,
        };
        openThread(nextConv);
      } else {
        setView("chats");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send message");
    } finally {
      setSending(false);
    }
  };

  const handleSendInThread = async () => {
    if (!activeConv?.id || !draft.trim() || sending) return;
    const text = draft.trim();
    setSending(true);
    try {
      const res = await fetch(
        `/api/chat/conversations/${encodeURIComponent(activeConv.id)}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ message: text }),
        },
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Message failed to send");
      }
      setDraft("");
      setMessages((prev) => [
        ...prev,
        {
          id: `local-${Date.now()}`,
          body: text,
          isMine: true,
          createdAt: new Date().toISOString(),
        },
      ]);
      window.setTimeout(() => {
        scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 40);
      void loadConversations();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Message failed to send");
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto flex h-[82dvh] max-h-[680px] w-full max-w-xl flex-col overflow-hidden rounded-t-[28px] border-t border-emerald-500/20 bg-background p-0 shadow-2xl"
      >
        {/* WhatsApp-Inspired Green Header */}
        <SheetHeader className="shrink-0 border-b border-border/60 bg-emerald-600/10 px-4 py-3 text-left dark:bg-emerald-500/10">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              {view === "thread" ? (
                <button
                  type="button"
                  onClick={() => setView("chats")}
                  aria-label="Back to all chats"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-background/80 text-foreground transition hover:bg-background"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              ) : (
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <MessageCircle className="h-5 w-5" />
                </span>
              )}
              <div className="min-w-0">
                <SheetTitle className="truncate text-sm font-bold text-foreground">
                  {view === "thread"
                    ? activeConv?.storeName || activeConv?.subject || "Store Chat"
                    : view === "chats"
                      ? "All Store Chats"
                      : product?.vendorName || "Ask About This Product"}
                </SheetTitle>
                <p className="truncate text-[11px] text-emerald-700 dark:text-emerald-400">
                  {view === "thread"
                    ? "Online · Direct store messaging"
                    : view === "chats"
                      ? `${conversations.length} conversation${conversations.length === 1 ? "" : "s"}`
                      : product?.name || "Chat directly with the store"}
                </p>
              </div>
            </div>

            {user ? (
              <div className="flex shrink-0 items-center rounded-full border border-emerald-500/25 bg-background/80 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setView("compose")}
                  className={cn(
                    "rounded-full px-2.5 py-1 transition-colors",
                    view === "compose"
                      ? "bg-emerald-600 text-white"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  This Item
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setView("chats");
                    void loadConversations();
                  }}
                  className={cn(
                    "rounded-full px-2.5 py-1 transition-colors",
                    view === "chats" || view === "thread"
                      ? "bg-emerald-600 text-white"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  All Chats
                </button>
              </div>
            ) : null}
          </div>
        </SheetHeader>

        {/* Body */}
        {!authLoading && !user ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <MessageCircle className="h-7 w-7" />
            </span>
            <p className="text-sm font-semibold text-foreground">
              Sign in to chat with stores
            </p>
            <p className="max-w-xs text-xs text-muted-foreground">
              Message store owners directly and keep all your store conversations synced right here.
            </p>
            <Button
              type="button"
              onClick={() => {
                onOpenChange(false);
                router.push(
                  `/${locale}/login?redirect=${encodeURIComponent(window.location.pathname)}`,
                );
              }}
              className="mt-1 rounded-full bg-emerald-600 px-6 text-white hover:bg-emerald-700"
            >
              Sign in to Chat
            </Button>
          </div>
        ) : view === "chats" ? (
          <div className="flex-1 overflow-y-auto divide-y divide-border/50 px-2 py-2">
            {loadingList ? (
              <div className="flex items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                <Store className="h-8 w-8 text-emerald-600/60" />
                <p className="text-sm font-semibold text-foreground">No store chats yet</p>
                <p className="text-xs text-muted-foreground">
                  Start a conversation about this product to chat with the store owner.
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setView("compose")}
                  className="mt-1 rounded-full bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  Ask About This Product
                </Button>
              </div>
            ) : (
              conversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => openThread(conv)}
                  className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors hover:bg-muted/60 active:bg-muted"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 font-bold text-emerald-700 dark:text-emerald-300">
                    {(conv.storeName || conv.subject || "S").slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-foreground">
                        {conv.storeName || conv.subject || "Store Chat"}
                      </span>
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        {formatShortTime(conv.lastMessageAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {conv.lastMessagePreview || "Tap to open conversation"}
                    </p>
                  </div>
                  {conv.unreadCount && conv.unreadCount > 0 ? (
                    <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[10px] font-bold text-white">
                      {conv.unreadCount}
                    </span>
                  ) : null}
                </button>
              ))
            )}
          </div>
        ) : view === "thread" ? (
          <>
            <div className="flex-1 space-y-2.5 overflow-y-auto bg-muted/25 px-4 py-3">
              {loadingMessages ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
                </div>
              ) : messages.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted-foreground">
                  No messages yet. Say hello below!
                </p>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex",
                      msg.isMine ? "justify-end" : "justify-start",
                    )}
                  >
                    <div
                      className={cn(
                        "max-w-[82%] rounded-2xl px-3.5 py-2 text-sm shadow-2xs",
                        msg.isMine
                          ? "rounded-br-sm bg-emerald-600 text-white"
                          : "rounded-bl-sm border border-border/60 bg-background text-foreground",
                      )}
                    >
                      <p className="whitespace-pre-wrap break-words leading-snug">
                        {msg.body}
                      </p>
                      <div
                        className={cn(
                          "mt-1 flex items-center justify-end gap-1 text-[10px]",
                          msg.isMine ? "text-white/80" : "text-muted-foreground",
                        )}
                      >
                        <span>{formatShortTime(msg.createdAt)}</span>
                        {msg.isMine ? <CheckCheck className="h-3 w-3" /> : null}
                      </div>
                    </div>
                  </div>
                ))
              )}
              <div ref={scrollEndRef} />
            </div>

            <div className="shrink-0 border-t border-border/60 bg-background px-3 py-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleSendInThread();
                    }
                  }}
                  placeholder="Type a message..."
                  className="h-11 min-w-0 flex-1 rounded-full border border-border/70 bg-muted/40 px-4 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-emerald-500"
                />
                <button
                  type="button"
                  disabled={sending || !draft.trim()}
                  onClick={() => void handleSendInThread()}
                  aria-label="Send message"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm transition hover:bg-emerald-700 active:scale-95 disabled:opacity-50"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col justify-between px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 text-center">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Ask anything about{" "}
                  <span className="font-semibold text-foreground">
                    {product?.name || "this product"}
                  </span>
                  . Your chat stays right inside this popup.
                </p>
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={sending}
                    onClick={() => void handleStartProductChat(q)}
                    className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-800 transition hover:bg-emerald-600 hover:text-white active:scale-95 dark:text-emerald-300"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleStartProductChat();
                  }
                }}
                placeholder="Message the store owner..."
                className="h-11 min-w-0 flex-1 rounded-full border border-border/70 bg-muted/40 px-4 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-emerald-500"
              />
              <button
                type="button"
                disabled={sending || !draft.trim()}
                onClick={() => void handleStartProductChat()}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-95 disabled:opacity-50"
              >
                {sending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>Send</span>
              </button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
