"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { MessageCircle } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getRoleDashboardPath } from "@/lib/access/role-dashboard";
import { useFallbackTranslator } from "@/hooks/use-fallback-translator";
import { ProductQuickChatSheet } from "./product-quick-chat-sheet";

interface StorefrontChatButtonProps {
  locale: string;
  vendorId?: string;
  vendorName: string;
  /**
   * Omitted on the vendor storefront, where the thread is about the store
   * itself rather than one product.
   */
  product?: {
    id: string;
    name: string;
    variantId?: string;
    variantName?: string;
  };
  label?: string;
  className?: string;
  /** Icon-only trigger, to sit beside the storefront's other channel buttons. */
  compact?: boolean;
  /**
   * Button styling. `ghost` where chat is a secondary control — the storefront
   * header, where Follow is the one filled button — `outline` everywhere else.
   */
  variant?: "outline" | "ghost";
}

/**
 * Storefront entry point into vendor chat.
 * Opens an interactive in-page bottom chat popup so shoppers stay on the product
 * or vendor page without navigating away to the account inbox.
 */
export function StorefrontChatButton({
  locale,
  vendorId,
  vendorName,
  product,
  label,
  className,
  compact = false,
  variant = "outline",
}: StorefrontChatButtonProps) {
  const { user, isLoading } = useAuth();
  const t = useTranslations();
  const tf = useFallbackTranslator(t);
  const resolvedLabel = label || tf("chat.chatWithVendor", "Chat with vendor");
  const [chatSheetOpen, setChatSheetOpen] = useState(false);
  const isGuest = !isLoading && !user;

  if (getRoleDashboardPath(locale, user?.role)) {
    return null;
  }

  const openChat = () => {
    if (isGuest) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("storify:open-auth-sheet", {
            detail: { reason: "chat" },
          }),
        );
      }
      return;
    }
    setChatSheetOpen(true);
  };

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={compact ? "icon" : "sm"}
        onClick={openChat}
        aria-label={compact ? resolvedLabel : undefined}
        className={cn(
          compact ? "size-9 rounded-full" : "h-9 rounded-sm",
          variant === "ghost" && "text-muted-foreground",
          className,
        )}
      >
        <MessageCircle className="size-4" />
        {compact ? null : resolvedLabel}
      </Button>

      <ProductQuickChatSheet
        open={chatSheetOpen}
        onOpenChange={setChatSheetOpen}
        vendorId={vendorId}
        vendorName={vendorName}
        product={product}
      />
    </>
  );
}
