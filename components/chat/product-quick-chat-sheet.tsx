"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, MessageCircle, Send } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "@/components/ui/toast-notification";
import { cn } from "@/lib/utils";

interface QuickChatMessage {
  id: string;
  sender: "customer" | "seller" | "system";
  text: string;
  time: string;
  pending?: boolean;
}

export interface ProductQuickChatSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vendorId?: string;
  vendorName?: string;
  product?: {
    id: string;
    name: string;
    variantId?: string;
    variantName?: string;
  };
}

const QUICK_QUESTIONS = [
  "Is this item currently in stock?",
  "How long does delivery take?",
  "Can you share more product details?",
];

function nowTimeLabel() {
  try {
    return new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "Now";
  }
}

export function ProductQuickChatSheet({
  open,
  onOpenChange,
  vendorId,
  vendorName,
  product,
}: ProductQuickChatSheetProps) {
  const { user, isLoading: authLoading } = useAuth();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<QuickChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Reset conversation thread when switching to a different product
  useEffect(() => {
    setConversationId(null);
    setMessages([]);
    setDraft("");
  }, [product?.id, vendorId]);

  // Auto-scroll to latest message
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, open]);

  // Load recent messages if we already have a conversationId when reopened
  useEffect(() => {
    if (!open || !conversationId || !user) return;
    let cancelled = false;
    void fetch(`/api/chat/conversations/${encodeURIComponent(conversationId)}/messages?limit=30`, {
      credentials: "include",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json) return;
        const rawList =
          json?.data?.messages ??
          json?.data?.items ??
          (Array.isArray(json?.data) ? json.data : null);
        if (!Array.isArray(rawList) || rawList.length === 0) return;
        const mapped: QuickChatMessage[] = rawList
          .map((m: Record<string, unknown>, idx: number) => {
            const body = String(m.body ?? m.message ?? m.text ?? "").trim();
            if (!body) return null;
            const role = String(m.senderType ?? m.senderRole ?? m.direction ?? "").toLowerCase();
            const isCustomer =
              role === "customer" || role === "user" || role === "inbound" || role === "buyer";
            return {
              id: String(m._id ?? m.id ?? `msg-${idx}`),
              sender: isCustomer ? "customer" : "seller",
              text: body,
              time: m.createdAt
                ? new Date(String(m.createdAt)).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "",
            } satisfies QuickChatMessage;
          })
          .filter(Boolean) as QuickChatMessage[];
        if (mapped.length > 0) {
          setMessages(mapped);
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [open, conversationId, user]);

  const sendMessage = useCallback(
    async (prefill?: string) => {
      const text = (prefill ?? draft).trim();
      if (!text || sending) return;

      if (!authLoading && !user) {
        onOpenChange(false);
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("storify:open-auth-sheet", {
              detail: { reason: "chat" },
            }),
          );
        }
        return;
      }

      const tempId = `local-${Date.now()}`;
      const clientMessageId = `qc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      setMessages((prev) => [
        ...prev,
        {
          id: tempId,
          sender: "customer",
          text,
          time: nowTimeLabel(),
          pending: true,
        },
      ]);
      if (!prefill) setDraft("");
      setSending(true);

      try {
        let res: Response;
        if (conversationId) {
          res = await fetch(
            `/api/chat/conversations/${encodeURIComponent(conversationId)}/messages`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({
                message: text,
                clientMessageId,
              }),
            },
          );
        } else {
          res = await fetch("/api/chat/conversations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
              message: text,
              productId: product?.id,
              vendorId: vendorId || undefined,
              variantId: product?.variantId || undefined,
              variantName: product?.variantName || undefined,
              clientMessageId,
            }),
          });
        }

        if (res.status === 401) {
          setMessages((prev) => prev.filter((m) => m.id !== tempId));
          onOpenChange(false);
          if (typeof window !== "undefined") {
            window.dispatchEvent(
              new CustomEvent("storify:open-auth-sheet", {
                detail: { reason: "chat" },
              }),
            );
          }
          return;
        }

        const json = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(json?.error || json?.message || "Could not send message");
        }

        const resolvedConvId =
          json?.data?.conversation?._id ||
          json?.data?.conversation?.id ||
          json?.data?.conversationId ||
          json?.data?._id ||
          conversationId;

        if (resolvedConvId && !conversationId) {
          setConversationId(String(resolvedConvId));
        }

        setMessages((prev) => {
          const updated = prev.map((m) =>
            m.id === tempId ? { ...m, pending: false } : m,
          );
          const hasReplyNotice = updated.some((m) => m.sender === "system");
          if (!hasReplyNotice) {
            updated.push({
              id: `sys-${Date.now()}`,
              sender: "system",
              text: `Message sent to ${vendorName || "Store Owner"}. You'll be notified as soon as they reply.`,
              time: nowTimeLabel(),
            });
          }
          return updated;
        });
      } catch (err) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setDraft(text);
        toast.error(
          err instanceof Error ? err.message : "Could not send message. Please try again.",
        );
      } finally {
        setSending(false);
        window.setTimeout(() => inputRef.current?.focus(), 60);
      }
    },
    [draft, sending, authLoading, user, onOpenChange, conversationId, product, vendorId, vendorName],
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="flex max-h-[82dvh] flex-col gap-0 rounded-t-3xl border-0 px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-2 sm:mx-auto sm:max-w-lg"
      >
        <SheetHeader className="shrink-0 pb-2 text-center">
          <SheetTitle className="flex items-center justify-center gap-2 text-base font-bold">
            <MessageCircle className="h-5 w-5 text-primary" />
            <span className="truncate">{vendorName || "Chat with Store Owner"}</span>
          </SheetTitle>
          {product?.name ? (
            <p className="truncate text-center text-xs text-muted-foreground">
              {product.name}
              {product.variantName ? ` · ${product.variantName}` : ""}
            </p>
          ) : null}
        </SheetHeader>

        {/* Conversation Area */}
        <div
          ref={scrollRef}
          className="min-h-[140px] max-h-[42dvh] flex-1 space-y-2.5 overflow-y-auto overscroll-contain py-2"
        >
          {messages.length === 0 ? (
            <div className="space-y-3 py-2 text-center">
              <p className="text-xs leading-relaxed text-muted-foreground">
                Ask anything about{" "}
                <span className="font-semibold text-foreground">
                  {product?.name || vendorName || "this store"}
                </span>
                . Pick a quick question or type your message below.
              </p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {QUICK_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={sending}
                    onClick={() => void sendMessage(q)}
                    className="rounded-full bg-foreground/[0.06] px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-primary/15 hover:text-primary active:scale-95 disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex flex-col",
                  msg.sender === "customer"
                    ? "items-end"
                    : msg.sender === "system"
                      ? "items-center"
                      : "items-start",
                )}
              >
                {msg.sender === "system" ? (
                  <p className="max-w-[90%] rounded-full bg-foreground/[0.05] px-3 py-1 text-center text-[11px] text-muted-foreground">
                    {msg.text}
                  </p>
                ) : (
                  <div
                    className={cn(
                      "max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed",
                      msg.sender === "customer"
                        ? "rounded-br-sm bg-primary text-primary-foreground"
                        : "rounded-bl-sm bg-foreground/[0.07] text-foreground",
                      msg.pending && "opacity-75",
                    )}
                  >
                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                    {msg.time ? (
                      <span
                        className={cn(
                          "mt-0.5 block text-[10px]",
                          msg.sender === "customer"
                            ? "text-right text-primary-foreground/75"
                            : "text-left text-muted-foreground",
                        )}
                      >
                        {msg.pending ? "Sending..." : msg.time}
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Input Row */}
        <div className="shrink-0 pt-2">
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={draft}
              disabled={sending}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder={
                !authLoading && !user
                  ? "Sign in to chat with store owner..."
                  : "Type a message..."
              }
              className="h-11 min-w-0 flex-1 rounded-full bg-foreground/[0.06] px-4 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/40 disabled:opacity-60"
            />
            <button
              type="button"
              disabled={sending || (!draft.trim() && Boolean(user))}
              onClick={() => void sendMessage()}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-xs font-bold text-primary-foreground shadow-sm transition active:scale-95 disabled:opacity-50"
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
      </SheetContent>
    </Sheet>
  );
}
