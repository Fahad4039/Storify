"use client";

import { useRouter } from "@/hooks/use-locale-navigation";
import { useTranslations } from "next-intl";
import { Store, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { buildLoginUrl } from "@/lib/auth/return-path";
import { useFallbackTranslator } from "@/hooks/use-fallback-translator";

/**
 * Enhanced "Sign in to start chatting" popup (Storify Launch 1.0.1):
 * - Displays the store icon + store name prominently right in the heading block.
 * - Clean black & white action button matching the storefront design system.
 */
export function StorefrontChatSignInDialog({
  open,
  onOpenChange,
  locale,
  inboxUrl,
  context,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locale: string;
  inboxUrl: string;
  /** "Store · Product" or "Store", shown prominently with the store icon. */
  context: string;
}) {
  const router = useRouter();
  const tf = useFallbackTranslator(useTranslations());

  const parts = context
    .split("·")
    .map((part) => part.trim())
    .filter(Boolean);
  const storeName = parts[0] || context;
  const productContext = parts.slice(1).join(" · ");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="space-y-3 text-left">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-border/60 bg-muted/70 text-foreground shadow-xs">
              <Store className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-base font-bold tracking-tight text-foreground">
                  {storeName}
                </span>
                <MessageCircle className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              </div>
              <DialogTitle className="mt-0.5 text-sm font-semibold text-muted-foreground">
                {tf("chat.signInToChatTitle", "Sign in to start chatting")}
              </DialogTitle>
            </div>
          </div>

          <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
            {tf(
              "chat.signInToChatDescription",
              "Your conversation with the store is kept in your account inbox, so you can pick it up any time and never lose a reply.",
            )}
          </DialogDescription>
        </DialogHeader>

        {productContext ? (
          <div className="rounded-xl border border-border/60 bg-muted/45 px-3.5 py-2.5 text-xs font-medium text-foreground/85">
            {productContext}
          </div>
        ) : null}

        <DialogFooter className="mt-1 gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            onClick={() => onOpenChange(false)}
          >
            {tf("chat.cancel", "Cancel")}
          </Button>
          <Button
            type="button"
            className="rounded-full bg-black text-white hover:bg-black/90 dark:bg-white dark:text-black dark:hover:bg-white/90"
            onClick={() => router.push(buildLoginUrl(locale, inboxUrl))}
          >
            {tf("chat.signIn", "Sign in")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
