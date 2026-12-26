"use client";

import { useMemo, useState, type CSSProperties } from "react";
import {
  Check,
  Copy,
  Download,
  FileText,
  Images,
  Link2,
  Loader2,
  Share2,
  Sparkles,
  Type,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { toast } from "@/components/ui/toast-notification";
import { cn } from "@/lib/utils";

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * "Copy link" + Affiliate Share & Copy Kit in the product page's share row.
 * Lets shoppers & affiliates copy Title, Description, Link, Copy All, or
 * download all product images in one tap.
 */
export function ShareCopyLink({
  url,
  productName,
  description,
  images,
  label,
  copiedLabel,
  failedLabel,
  className,
  style,
}: {
  url: string;
  productName?: string;
  description?: string;
  images?: string[];
  label: string;
  copiedLabel: string;
  failedLabel: string;
  className?: string;
  style?: CSSProperties;
}) {
  const isMobile = useIsMobile();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [open, setOpen] = useState(false);

  const cleanDescription = useMemo(
    () => (description ? stripHtml(description) : ""),
    [description],
  );
  const uniqueImages = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const img of images ?? []) {
      const trimmed = typeof img === "string" ? img.trim() : "";
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        out.push(trimmed);
      }
    }
    return out;
  }, [images]);

  const copyValue = async (key: string, text: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(successMessage);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      toast.error(failedLabel);
    }
  };

  const downloadAllImages = async () => {
    if (uniqueImages.length === 0 || downloading) return;
    setDownloading(true);
    const safeSlug = (productName || "product")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "product";

    let savedCount = 0;
    try {
      for (let i = 0; i < uniqueImages.length; i++) {
        const src = uniqueImages[i];
        try {
          const response = await fetch(src, { mode: "cors" });
          if (!response.ok) throw new Error("fetch failed");
          const blob = await response.blob();
          const ext = blob.type.includes("png")
            ? "png"
            : blob.type.includes("webp")
              ? "webp"
              : "jpg";
          const objectUrl = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = objectUrl;
          a.download = `${safeSlug}-${i + 1}.${ext}`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
          savedCount += 1;
        } catch {
          // Fallback for cross-origin images without CORS headers
          const a = document.createElement("a");
          a.href = src;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.download = `${safeSlug}-${i + 1}.jpg`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          savedCount += 1;
        }
        if (i < uniqueImages.length - 1) {
          await new Promise((r) => window.setTimeout(r, 180));
        }
      }
      toast.success(
        savedCount === 1
          ? "Product image downloaded"
          : `${savedCount} product images downloaded`,
      );
    } catch {
      toast.error("Could not download images");
    } finally {
      setDownloading(false);
    }
  };

  const allText = useMemo(() => {
    const parts: string[] = [];
    if (productName?.trim()) parts.push(productName.trim());
    if (cleanDescription) parts.push(cleanDescription);
    if (url.trim()) parts.push(url.trim());
    return parts.join("\n\n");
  }, [productName, cleanDescription, url]);

  const copiedLink = copiedKey === "link";
  const LinkIcon = copiedLink ? Check : Link2;
  const hasToolkit = Boolean(productName || cleanDescription || uniqueImages.length > 0);

  const toolkitBody = (
    <div className="grid gap-2">
      {productName ? (
        <button
          type="button"
          onClick={() => void copyValue("title", productName.trim(), "Product title copied")}
          className="flex w-full items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/40 px-3 py-2.5 text-left text-xs font-semibold text-foreground transition hover:bg-muted/80 active:scale-[0.98]"
        >
          <span className="inline-flex min-w-0 items-center gap-2.5">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-blue-500/12 text-blue-600 dark:text-blue-400">
              <Type className="h-3.5 w-3.5" />
            </span>
            <span className="truncate">Copy Title</span>
          </span>
          {copiedKey === "title" ? (
            <Check className="h-4 w-4 shrink-0 text-emerald-500" />
          ) : (
            <Copy className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          )}
        </button>
      ) : null}

      {cleanDescription ? (
        <button
          type="button"
          onClick={() =>
            void copyValue("desc", cleanDescription, "Product description copied")
          }
          className="flex w-full items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/40 px-3 py-2.5 text-left text-xs font-semibold text-foreground transition hover:bg-muted/80 active:scale-[0.98]"
        >
          <span className="inline-flex min-w-0 items-center gap-2.5">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-violet-500/12 text-violet-600 dark:text-violet-400">
              <FileText className="h-3.5 w-3.5" />
            </span>
            <span className="truncate">Copy Description</span>
          </span>
          {copiedKey === "desc" ? (
            <Check className="h-4 w-4 shrink-0 text-emerald-500" />
          ) : (
            <Copy className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          )}
        </button>
      ) : null}

      <button
        type="button"
        onClick={() => void copyValue("sheet-link", url, copiedLabel)}
        className="flex w-full items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/40 px-3 py-2.5 text-left text-xs font-semibold text-foreground transition hover:bg-muted/80 active:scale-[0.98]"
      >
        <span className="inline-flex min-w-0 items-center gap-2.5">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <Link2 className="h-3.5 w-3.5" />
          </span>
          <span className="truncate">Copy Link</span>
        </span>
        {copiedKey === "sheet-link" ? (
          <Check className="h-4 w-4 shrink-0 text-emerald-500" />
        ) : (
          <Copy className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        )}
      </button>

      <button
        type="button"
        onClick={() => void copyValue("all", allText, "Title, description & link copied")}
        className="flex w-full items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/10 px-3 py-2.5 text-left text-xs font-bold text-primary transition hover:bg-primary/15 active:scale-[0.98]"
      >
        <span className="inline-flex min-w-0 items-center gap-2.5">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <span className="truncate">Copy All (Title + Desc + Link)</span>
        </span>
        {copiedKey === "all" ? (
          <Check className="h-4 w-4 shrink-0 text-emerald-500" />
        ) : (
          <Copy className="h-3.5 w-3.5 shrink-0" />
        )}
      </button>

      {uniqueImages.length > 0 ? (
        <button
          type="button"
          disabled={downloading}
          onClick={() => void downloadAllImages()}
          className="flex w-full items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/40 px-3 py-2.5 text-left text-xs font-semibold text-foreground transition hover:bg-muted/80 active:scale-[0.98] disabled:opacity-60"
        >
          <span className="inline-flex min-w-0 items-center gap-2.5">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400">
              {downloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Images className="h-3.5 w-3.5" />
              )}
            </span>
            <span className="truncate">
              {downloading
                ? "Downloading images..."
                : `Download All Images (${uniqueImages.length})`}
            </span>
          </span>
          <Download className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </button>
      ) : null}
    </div>
  );

  const toolkitTrigger = (
    <button
      type="button"
      aria-label="Affiliate Share & Copy Kit"
      title="Copy Title, Description, Link & Download Images"
      className={cn(
        className,
        "w-auto gap-1.5 px-2.5 text-xs font-semibold",
      )}
      style={{ ...style, width: "auto" }}
    >
      <Share2 className="h-3.5 w-3.5 shrink-0" />
      <span>Copy &amp; Save Kit</span>
    </button>
  );

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={() => void copyValue("link", url, copiedLabel)}
        aria-label={copiedLink ? copiedLabel : label}
        title={copiedLink ? copiedLabel : label}
        className={cn(className, copiedLink && "border-green-500 text-green-600")}
        style={style}
      >
        <LinkIcon className="h-4 w-4" />
      </button>

      {hasToolkit ? (
        isMobile ? (
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>{toolkitTrigger}</SheetTrigger>
            <SheetContent
              side="bottom"
              className="rounded-t-2xl px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5"
            >
              <SheetHeader className="mb-3 text-left">
                <SheetTitle className="flex items-center gap-2 text-base font-bold">
                  <Share2 className="h-4 w-4 text-primary" />
                  <span>Share &amp; Affiliate Copy Kit</span>
                </SheetTitle>
              </SheetHeader>
              {toolkitBody}
            </SheetContent>
          </Sheet>
        ) : (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>{toolkitTrigger}</PopoverTrigger>
            <PopoverContent align="start" className="w-[300px] rounded-2xl p-3.5">
              <p className="mb-2.5 flex items-center gap-2 text-xs font-bold text-foreground">
                <Share2 className="h-3.5 w-3.5 text-primary" />
                <span>Share &amp; Affiliate Copy Kit</span>
              </p>
              {toolkitBody}
            </PopoverContent>
          </Popover>
        )
      ) : null}
    </span>
  );
}
