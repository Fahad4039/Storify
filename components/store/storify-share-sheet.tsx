"use client";

import { useState } from "react";
import { Check, Copy, Mail, MessageCircle, Send, Share2 } from "lucide-react";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

interface StorifyShareSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  url?: string;
}

/**
 * Custom Storify Glassy Bottom Share Sheet (v3.3.0).
 *
 * - Replaces the browser's default OS share popup with a native-feeling
 *   Storify frosted-glass bottom drawer (swipe down or tap outside to close;
 *   no close X icon).
 */
export function StorifyShareSheet({
  open,
  onOpenChange,
  title,
  url,
}: StorifyShareSheetProps) {
  const [copied, setCopied] = useState(false);

  const shareUrl =
    url || (typeof window !== "undefined" ? window.location.href : "");
  const shareTitle =
    title ||
    (typeof document !== "undefined" ? document.title : "") ||
    "Storify";

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(`${shareTitle} ${shareUrl}`);
  const encodedTitle = encodeURIComponent(shareTitle);

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Link copied!");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.info(shareUrl);
    }
  };

  const handleNativeMore = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: shareTitle, url: shareUrl });
        onOpenChange(false);
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    await handleCopy();
  };

  const channels = [
    {
      id: "whatsapp",
      label: "WhatsApp",
      href: `https://wa.me/?text=${encodedText}`,
      bg: "bg-[#25D366]/15 text-[#16a34a] dark:text-[#4ade80]",
      icon: MessageCircle,
    },
    {
      id: "telegram",
      label: "Telegram",
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`,
      bg: "bg-[#229ED9]/15 text-[#0284c7] dark:text-[#38bdf8]",
      icon: Send,
    },
    {
      id: "facebook",
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      bg: "bg-[#1877F2]/15 text-[#1d4ed8] dark:text-[#60a5fa]",
      icon: Share2,
    },
    {
      id: "email",
      label: "Email",
      href: `mailto:?subject=${encodedTitle}&body=${encodedText}`,
      bg: "bg-foreground/10 text-foreground",
      icon: Mail,
    },
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="rounded-t-[28px] border-t border-white/25 bg-background/76 px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-2 shadow-2xl backdrop-blur-2xl backdrop-saturate-150 dark:border-white/12 dark:bg-background/74"
      >
        <SheetHeader className="p-0 pb-3 text-left">
          <SheetTitle className="text-base font-bold tracking-tight text-foreground">
            Share
          </SheetTitle>
          <SheetDescription className="truncate text-xs text-muted-foreground">
            {shareTitle}
          </SheetDescription>
        </SheetHeader>

        {/* Quick Channel Grid */}
        <div className="grid grid-cols-4 gap-3 py-2">
          {channels.map((ch) => {
            const Icon = ch.icon;
            return (
              <a
                key={ch.id}
                href={ch.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onOpenChange(false)}
                className="flex flex-col items-center gap-1.5 rounded-2xl p-2 transition active:scale-95 hover:bg-foreground/[0.04]"
              >
                <span
                  className={cn(
                    "inline-flex h-12 w-12 items-center justify-center rounded-full shadow-xs",
                    ch.bg,
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-semibold text-foreground/85">
                  {ch.label}
                </span>
              </a>
            );
          })}
        </div>

        {/* Copy Link + More Apps Row */}
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className={cn(
              "flex h-12 flex-1 items-center justify-center gap-2 rounded-full border px-4 text-sm font-bold transition active:scale-[0.98]",
              copied
                ? "border-emerald-500/40 bg-emerald-500 text-white"
                : "border-border/70 bg-foreground/[0.06] text-foreground hover:bg-foreground/[0.1]",
            )}
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" strokeWidth={2.5} />
                <span>Link Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                <span>Copy Link</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleNativeMore()}
            aria-label="More share options"
            className="inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-full border border-border/70 bg-foreground/[0.06] px-4 text-sm font-semibold text-foreground transition hover:bg-foreground/[0.1] active:scale-95"
          >
            <Share2 className="h-4 w-4" />
            <span>More</span>
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
