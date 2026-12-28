"use client";

import { useState, useCallback, useRef } from "react";
import { ExternalLink, FileText, Loader2, ShieldCheck } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";

export interface CheckoutPolicyLinkItem {
  label: string;
  href: string;
}

interface CheckoutPolicyLinksProps {
  links: CheckoutPolicyLinkItem[];
}

interface ParsedPolicyBlock {
  type: "h1" | "h2" | "h3" | "p" | "li";
  text: string;
}

function extractReadableBlocks(html: string): ParsedPolicyBlock[] {
  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    return [];
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");

  // Strip non-content elements so only the actual policy body remains.
  doc
    .querySelectorAll(
      "script, style, noscript, svg, nav, header, footer, iframe, button, form, aside",
    )
    .forEach((el) => el.remove());

  const root =
    doc.querySelector("article") ||
    doc.querySelector("main") ||
    doc.querySelector('[role="main"]') ||
    doc.body;

  if (!root) return [];

  const blocks: ParsedPolicyBlock[] = [];
  const seen = new Set<string>();
  const nodes = root.querySelectorAll("h1, h2, h3, h4, p, li");

  nodes.forEach((node) => {
    const raw = (node.textContent || "").replace(/\s+/g, " ").trim();
    if (!raw || raw.length < 3) return;
    const tag = node.tagName.toLowerCase();
    const key = `${tag}:${raw}`;
    if (seen.has(key)) return;
    seen.add(key);

    if (tag === "h1") blocks.push({ type: "h1", text: raw });
    else if (tag === "h2") blocks.push({ type: "h2", text: raw });
    else if (tag === "h3" || tag === "h4") blocks.push({ type: "h3", text: raw });
    else if (tag === "li") blocks.push({ type: "li", text: raw });
    else blocks.push({ type: "p", text: raw });
  });

  if (blocks.length === 0) {
    const fallback = (root.textContent || "").replace(/\s+/g, " ").trim();
    if (fallback) {
      blocks.push({ type: "p", text: fallback });
    }
  }

  return blocks;
}

export function CheckoutPolicyLinks({ links }: CheckoutPolicyLinksProps) {
  const [open, setOpen] = useState(false);
  const [activeLink, setActiveLink] = useState<CheckoutPolicyLinkItem | null>(
    null,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blocks, setBlocks] = useState<ParsedPolicyBlock[]>([]);
  const cacheRef = useRef<Map<string, ParsedPolicyBlock[]>>(new Map());

  const openPolicy = useCallback(async (link: CheckoutPolicyLinkItem) => {
    setActiveLink(link);
    setOpen(true);
    setError(null);

    const cached = cacheRef.current.get(link.href);
    if (cached && cached.length > 0) {
      setBlocks(cached);
      setLoading(false);
      return;
    }

    setBlocks([]);
    setLoading(true);

    try {
      const targetUrl =
        link.href.startsWith("/") && typeof window !== "undefined"
          ? `${window.location.origin}${link.href}`
          : link.href;

      const res = await fetch(targetUrl, {
        headers: { Accept: "text/html,application/xhtml+xml" },
        credentials: "same-origin",
      });
      if (!res.ok) {
        throw new Error(`Could not load ${link.label} (${res.status})`);
      }
      const html = await res.text();
      const parsed = extractReadableBlocks(html);
      if (parsed.length === 0) {
        throw new Error(`No readable policy text found for ${link.label}.`);
      }
      cacheRef.current.set(link.href, parsed);
      setBlocks(parsed);
    } catch {
      setError(
        `We couldn't load the full ${link.label} preview right here. You can open it directly in a new tab below.`,
      );
    } finally {
      setLoading(false);
    }
  }, []);

  if (!links.length) return null;

  return (
    <>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-0.5">
        {links.map((link, index) => (
          <button
            key={`${link.href}-${index}`}
            type="button"
            onClick={() => void openPolicy(link)}
            className="cursor-pointer bg-transparent text-xs text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            {link.label}
          </button>
        ))}
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto flex max-h-[82dvh] w-full max-w-[560px] flex-col rounded-t-3xl border-t border-border/70 bg-background/95 p-0 backdrop-blur-xl"
        >
          <div className="mx-auto mt-2.5 h-1.5 w-11 shrink-0 rounded-full bg-muted-foreground/25" />

          <SheetHeader className="shrink-0 border-b border-border/60 px-5 pt-3 pb-3.5 text-left">
            <div className="flex items-center justify-between gap-3 pr-7">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-muted/40">
                  <FileText className="h-4 w-4 text-foreground" />
                </div>
                <div className="min-w-0">
                  <SheetTitle className="truncate text-base font-bold text-foreground">
                    {activeLink?.label || "Store Policy"}
                  </SheetTitle>
                  <SheetDescription className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <ShieldCheck className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>Checkout policy details</span>
                  </SheetDescription>
                </div>
              </div>
            </div>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            {loading ? (
              <div className="flex flex-col items-center justify-center gap-2.5 py-12 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                <p className="text-xs font-medium text-muted-foreground">
                  Loading {activeLink?.label}...
                </p>
              </div>
            ) : error ? (
              <div className="space-y-3 rounded-2xl border border-border/60 bg-muted/25 p-4 text-center">
                <p className="text-sm text-muted-foreground">{error}</p>
                {activeLink ? (
                  <Button asChild variant="outline" size="sm" className="rounded-xl">
                    <a
                      href={activeLink.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5"
                    >
                      <span>Open {activeLink.label}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="space-y-3 pb-4 text-sm leading-relaxed text-foreground/90">
                {blocks.map((block, idx) => {
                  if (block.type === "h1") {
                    return (
                      <h3
                        key={idx}
                        className="pt-1 text-base font-bold tracking-tight text-foreground break-words"
                      >
                        {block.text}
                      </h3>
                    );
                  }
                  if (block.type === "h2") {
                    return (
                      <h4
                        key={idx}
                        className="pt-2 text-sm font-bold text-foreground break-words"
                      >
                        {block.text}
                      </h4>
                    );
                  }
                  if (block.type === "h3") {
                    return (
                      <h5
                        key={idx}
                        className="pt-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground break-words"
                      >
                        {block.text}
                      </h5>
                    );
                  }
                  if (block.type === "li") {
                    return (
                      <div key={idx} className="flex items-start gap-2 pl-1">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/60" />
                        <p className="text-sm text-muted-foreground break-words">
                          {block.text}
                        </p>
                      </div>
                    );
                  }
                  return (
                    <p
                      key={idx}
                      className="text-sm text-muted-foreground break-words"
                    >
                      {block.text}
                    </p>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border/60 bg-background/95 px-5 py-3">
            {activeLink ? (
              <a
                href={activeLink.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                <span>Open full page</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <span />
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setOpen(false)}
              className="h-9 rounded-xl px-4 text-xs font-semibold"
            >
              Close
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
