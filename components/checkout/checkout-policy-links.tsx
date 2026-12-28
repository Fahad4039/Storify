"use client";

import { useState } from "react";
import { CalendarDays, FileText, X } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

export interface CheckoutPolicySection {
  title: string;
  html: string;
}

export interface CheckoutPolicyDocument {
  label: string;
  href: string;
  title: string;
  intro: string;
  updated: string;
  sections: CheckoutPolicySection[];
}

interface CheckoutPolicyLinksProps {
  policies: CheckoutPolicyDocument[];
}

/**
 * Checkout-only bottom-sheet policy reader (Storify v3.5.0).
 * Renders the exact real formatted policy sections (headings, bold text, lists,
 * paragraphs, and last-updated date) directly from the store's legal pages
 * inside a clean native bottom sheet — zero duplicates, zero external redirects.
 */
export function CheckoutPolicyLinks({ policies }: CheckoutPolicyLinksProps) {
  const [open, setOpen] = useState(false);
  const [activePolicy, setActivePolicy] =
    useState<CheckoutPolicyDocument | null>(null);

  if (!policies.length) return null;

  const openPolicy = (policy: CheckoutPolicyDocument) => {
    setActivePolicy(policy);
    setOpen(true);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-0.5">
        {policies.map((policy, index) => (
          <button
            key={`${policy.href}-${index}`}
            type="button"
            onClick={() => openPolicy(policy)}
            className="cursor-pointer bg-transparent text-xs text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            {policy.label}
          </button>
        ))}
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="mx-auto flex max-h-[85dvh] w-full max-w-[560px] flex-col gap-0 overflow-hidden rounded-t-[28px] border-t border-border/70 bg-background/98 p-0 shadow-2xl backdrop-blur-xl"
        >
          {/* Real bottom-sheet drag bar */}
          <div className="flex shrink-0 justify-center pt-3 pb-1">
            <span
              aria-hidden="true"
              className="h-1.5 w-11 rounded-full bg-muted-foreground/30"
            />
          </div>

          <SheetHeader className="shrink-0 border-b border-border/60 px-5 pt-2 pb-3.5 text-left">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-muted/40">
                  <FileText className="h-4 w-4 text-foreground" />
                </span>
                <div className="min-w-0">
                  <SheetTitle className="truncate text-base font-bold tracking-tight text-foreground">
                    {activePolicy?.title || activePolicy?.label || "Policy"}
                  </SheetTitle>
                  <SheetDescription className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    {activePolicy?.updated ? (
                      <>
                        <CalendarDays className="h-3 w-3 shrink-0" />
                        <span>Updated {activePolicy.updated}</span>
                      </>
                    ) : (
                      <span>Store policy</span>
                    )}
                  </SheetDescription>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close policy"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border/60 bg-muted/40 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-5 py-5">
            {activePolicy ? (
              <div className="space-y-6 pb-4">
                {activePolicy.intro ? (
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {activePolicy.intro}
                  </p>
                ) : null}

                {activePolicy.sections.length > 0 ? (
                  <div className="space-y-6">
                    {activePolicy.sections.map((section, idx) => (
                      <section key={idx} className="space-y-2">
                        {section.title ? (
                          <h3 className="text-[15px] font-bold leading-snug tracking-tight text-foreground">
                            {section.title}
                          </h3>
                        ) : null}
                        <div
                          className="rich-text-content text-[13.5px] leading-relaxed text-foreground/85 [&_strong]:font-semibold [&_strong]:text-foreground [&_b]:font-semibold [&_b]:text-foreground [&_h3]:mt-3 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-foreground [&_h4]:mt-2.5 [&_h4]:text-[13.5px] [&_h4]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_p]:my-2 [&_a]:underline [&_a]:underline-offset-4"
                          dangerouslySetInnerHTML={{ __html: section.html }}
                        />
                      </section>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    This policy has not been configured yet.
                  </p>
                )}
              </div>
            ) : null}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
