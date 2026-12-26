"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { StylishAccordionIcon } from "@/components/ui/stylish-accordion-icon";
import { ElectronicsSectionHeading } from "@/components/store/sections/themes/electronics-section-heading";

type SectionTabId = "overview" | "product-details" | "description" | "reviews";

function readStickyHeaderOffset(): number {
  if (typeof window === "undefined") return 78;
  const raw = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue("--storefront-header-height");
  const parsed = Number.parseFloat(raw);
  return (Number.isFinite(parsed) && parsed > 0 ? parsed : 64) + 14;
}

/**
 * Vertical Exclusive Accordion for Product Page Sections (Storify v3.3.12):
 * - Vertically stacked: Overview, Product Details, Description, Reviews.
 * - Clean `+` button on the right (rotates smoothly into `×` when open).
 * - ALL closed by default (`active = null`).
 * - Opening any item automatically closes the previously open one, positions
 *   its section content right beneath the tapped row, and keeps the opened
 *   section header anchored in view so switching from a tall Description to
 *   Reviews never leaves the shopper stranded at the bottom of the page.
 */
export function ProductSectionTabs({
  sectionTargets,
}: {
  sectionTargets: { specifications: boolean; reviews: boolean };
}) {
  // All 4 closed by default
  const [active, setActive] = useState<SectionTabId | null>(null);
  const homeRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const slotRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const pendingScrollIdRef = useRef<SectionTabId | null>(null);
  const originalParentsRef = useRef<
    Map<HTMLElement, { parent: Node; nextSibling: Node | null }>
  >(new Map());

  const sectionTabs: { id: SectionTabId; label: string }[] = [
    { id: "overview", label: "Overview" },
    ...(sectionTargets.specifications
      ? [{ id: "product-details" as const, label: "Product Details" }]
      : []),
    { id: "description", label: "Description" },
    ...(sectionTargets.reviews
      ? [{ id: "reviews" as const, label: "Reviews" }]
      : []),
  ];

  const rememberAndMove = useCallback(
    (el: HTMLElement | null | undefined, targetSlot: HTMLDivElement | null) => {
      if (!el || !targetSlot) return;
      if (!originalParentsRef.current.has(el) && el.parentNode) {
        originalParentsRef.current.set(el, {
          parent: el.parentNode,
          nextSibling: el.nextSibling,
        });
      }
      if (el.parentNode !== targetSlot) {
        targetSlot.appendChild(el);
      }
    },
    [],
  );

  const applyAccordionState = useCallback(
    (openId: SectionTabId | null) => {
      const page = homeRef.current?.closest("section");
      const overviewEl = page?.querySelector<HTMLElement>('[data-section="overview"]');
      const detailsEl = page?.querySelector<HTMLElement>('[data-section="product-details"]');
      const inlineSpecEl = page?.querySelector<HTMLElement>('[data-section="specifications"]');
      const descEl = page?.querySelector<HTMLElement>('[data-section="description"]');
      const specSectionEl = document.getElementById("specifications");
      const revEl = document.getElementById("reviews");

      const setShown = (el: HTMLElement | null | undefined, show: boolean) => {
        if (!el) return;
        el.classList.remove("hidden");
        el.style.display = show ? "" : "none";
        el.setAttribute("aria-hidden", show ? "false" : "true");
      };

      // Move active section content directly under its accordion row
      if (openId === "overview") {
        rememberAndMove(overviewEl, slotRefs.current["overview"]);
      } else if (openId === "product-details") {
        rememberAndMove(detailsEl, slotRefs.current["product-details"]);
        rememberAndMove(specSectionEl, slotRefs.current["product-details"]);
      } else if (openId === "description") {
        rememberAndMove(descEl, slotRefs.current["description"]);
      } else if (openId === "reviews") {
        rememberAndMove(revEl, slotRefs.current["reviews"]);
      }

      setShown(overviewEl, openId === "overview");
      setShown(detailsEl, openId === "product-details");
      setShown(inlineSpecEl, openId === "product-details");
      setShown(specSectionEl, openId === "product-details");
      setShown(descEl, openId === "description");
      setShown(revEl, openId === "reviews");
    },
    [rememberAndMove],
  );

  useEffect(() => {
    applyAccordionState(active);

    const scrollTargetId = pendingScrollIdRef.current;
    if (!scrollTargetId || scrollTargetId !== active) return;
    pendingScrollIdRef.current = null;

    const alignOpenedRow = () => {
      const rowEl = rowRefs.current[scrollTargetId];
      if (!rowEl) return;
      const offset = readStickyHeaderOffset();
      const rect = rowEl.getBoundingClientRect();
      const targetTop = Math.max(0, window.scrollY + rect.top - offset);
      // If collapsing a tall section above pushed this row far above the
      // viewport, jump cleanly into view right away; otherwise glide smoothly.
      const jumpedFarAbove = rect.top < -80;
      window.scrollTo({
        top: targetTop,
        behavior: jumpedFarAbove ? "auto" : "smooth",
      });
    };

    const raf1 = window.requestAnimationFrame(() => {
      alignOpenedRow();
      // Second pass once lazy content (such as ReviewsList) settles its frame
      window.requestAnimationFrame(() => {
        const rowEl = rowRefs.current[scrollTargetId];
        if (!rowEl) return;
        const offset = readStickyHeaderOffset();
        const rect = rowEl.getBoundingClientRect();
        if (rect.top < offset - 24 || rect.top > window.innerHeight * 0.45) {
          window.scrollTo({
            top: Math.max(0, window.scrollY + rect.top - offset),
            behavior: "smooth",
          });
        }
      });
    });

    return () => window.cancelAnimationFrame(raf1);
  }, [active, applyAccordionState]);

  // Restore any moved DOM nodes cleanly on unmount
  useEffect(() => {
    const savedMap = originalParentsRef.current;
    return () => {
      savedMap.forEach(({ parent, nextSibling }, el) => {
        try {
          el.style.display = "";
          el.removeAttribute("aria-hidden");
          if (nextSibling && nextSibling.parentNode === parent) {
            parent.insertBefore(el, nextSibling);
          } else {
            parent.appendChild(el);
          }
        } catch {
          // Ignore if parent already unmounted
        }
      });
      savedMap.clear();
    };
  }, []);

  // Only open automatically if user explicitly tapped a #reviews / #specifications anchor link
  useEffect(() => {
    const syncHash = () => {
      if (window.location.hash === "#reviews" && sectionTargets.reviews) {
        pendingScrollIdRef.current = "reviews";
        setActive("reviews");
      } else if (
        window.location.hash === "#specifications" &&
        sectionTargets.specifications
      ) {
        pendingScrollIdRef.current = "product-details";
        setActive("product-details");
      } else if (window.location.hash === "#description") {
        pendingScrollIdRef.current = "description";
        setActive("description");
      }
    };
    syncHash();
    const onSelectTab = (ev: Event) => {
      const detail = (ev as CustomEvent<{ tab?: string }>).detail;
      const tab = detail?.tab;
      if (tab === "reviews" && sectionTargets.reviews) {
        pendingScrollIdRef.current = "reviews";
        setActive("reviews");
        window.setTimeout(() => {
          const el = rowRefs.current["reviews"] ?? document.getElementById("reviews");
          el?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 80);
      } else if (tab === "specifications" && sectionTargets.specifications) {
        pendingScrollIdRef.current = "product-details";
        setActive("product-details");
      } else if (tab === "description") {
        pendingScrollIdRef.current = "description";
        setActive("description");
      }
    };
    window.addEventListener("hashchange", syncHash);
    window.addEventListener("storify:select-product-tab", onSelectTab);
    return () => {
      window.removeEventListener("hashchange", syncHash);
      window.removeEventListener("storify:select-product-tab", onSelectTab);
    };
  }, [sectionTargets.reviews, sectionTargets.specifications]);

  const toggleSection = (id: SectionTabId) => {
    setActive((prev) => {
      const next = prev === id ? null : id;
      pendingScrollIdRef.current = next;
      return next;
    });
  };

  return (
    <div ref={homeRef} className="mb-2 flex w-full flex-col gap-2 border-0">
      {sectionTabs.map(({ id, label }) => {
        const isOpen = active === id;
        return (
          <div
            key={id}
            data-section-tab={id}
            ref={(el) => {
              rowRefs.current[id] = el;
            }}
            className="w-full overflow-hidden rounded-2xl border-0 bg-foreground/[0.04] transition-colors dark:bg-white/[0.05]"
          >
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggleSection(id)}
              className="flex w-full items-center justify-between gap-3 border-0 px-4 py-3.5 text-left text-foreground transition-colors active:opacity-80"
            >
              <ElectronicsSectionHeading
                title={label}
                as="span"
                emphasis={id === "product-details" ? "first" : "last"}
                className="text-left text-[17px] leading-snug sm:text-[19px]"
              />
              <StylishAccordionIcon open={isOpen} />
            </button>

            <div
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="min-h-0 overflow-hidden">
                <div
                  ref={(el) => {
                    slotRefs.current[id] = el;
                  }}
                  data-section-tabs-slot={id}
                  className={cn("border-0 px-4", isOpen ? "pb-4 pt-1" : "py-0")}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
