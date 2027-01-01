"use client";

import { useCallback, useEffect, useRef } from "react";
import { ElectronicsSectionHeading } from "@/components/store/sections/themes/electronics-section-heading";

type SectionTabId = "overview" | "product-details" | "description" | "reviews";

/**
 * Product Page 4 Info Sections (Storify Launch 1.0.1):
 * - Overview, Product Details, Description, Reviews are ALL permanently open (no dropdown/accordion).
 * - Product Details slot is always mounted so SKU / Category / Origin / Barcode ALWAYS live
 *   strictly inside Product Details and NEVER leak after Reviews.
 * - Completely transparent (no card/box background), all 4 section headings centered.
 */
export function ProductSectionTabs({
  sectionTargets,
}: {
  sectionTargets: { specifications: boolean; reviews: boolean };
}) {
  const homeRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const slotRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const originalParentsRef = useRef<
    Map<HTMLElement, { parent: Node; nextSibling: Node | null }>
  >(new Map());

  const sectionTabs: { id: SectionTabId; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "product-details", label: "Product Details" },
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

  // Mount and display all 4 sections permanently inside their transparent centered slots
  useEffect(() => {
    const page = homeRef.current?.closest("section");
    const overviewEl = page?.querySelector<HTMLElement>('[data-section="overview"]');
    const detailsEl = page?.querySelector<HTMLElement>('[data-section="product-details"]');
    const inlineSpecEl = page?.querySelector<HTMLElement>('[data-section="specifications"]');
    const descEl = page?.querySelector<HTMLElement>('[data-section="description"]');
    const specSectionEl = document.getElementById("specifications");
    const revEl = document.getElementById("reviews");

    const showEl = (el: HTMLElement | null | undefined) => {
      if (!el) return;
      el.classList.remove("hidden");
      el.style.display = "";
      el.setAttribute("aria-hidden", "false");
    };

    rememberAndMove(overviewEl, slotRefs.current["overview"]);
    rememberAndMove(detailsEl, slotRefs.current["product-details"]);
    rememberAndMove(inlineSpecEl, slotRefs.current["product-details"]);
    rememberAndMove(specSectionEl, slotRefs.current["product-details"]);
    rememberAndMove(descEl, slotRefs.current["description"]);
    rememberAndMove(revEl, slotRefs.current["reviews"]);

    showEl(overviewEl);
    showEl(detailsEl);
    showEl(inlineSpecEl);
    showEl(specSectionEl);
    showEl(descEl);
    showEl(revEl);
  }, [rememberAndMove, sectionTargets.reviews, sectionTargets.specifications]);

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

  // Support smooth scrolling when deep-linking to #reviews / #specifications / #description
  useEffect(() => {
    const scrollToTarget = (tabId: SectionTabId) => {
      const el = rowRefs.current[tabId];
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
    const onSelectTab = (ev: Event) => {
      const detail = (ev as CustomEvent<{ tab?: string }>).detail;
      const tab = detail?.tab;
      if (tab === "reviews" && sectionTargets.reviews) {
        scrollToTarget("reviews");
      } else if (tab === "specifications") {
        scrollToTarget("product-details");
      } else if (tab === "description") {
        scrollToTarget("description");
      }
    };
    window.addEventListener("storify:select-product-tab", onSelectTab);
    return () => {
      window.removeEventListener("storify:select-product-tab", onSelectTab);
    };
  }, [sectionTargets.reviews, sectionTargets.specifications]);

  return (
    <div ref={homeRef} className="mb-1 flex w-full flex-col gap-5 border-0 bg-transparent">
      {sectionTabs.map(({ id, label }) => (
        <div
          key={id}
          data-section-tab={id}
          ref={(el) => {
            rowRefs.current[id] = el;
          }}
          className="w-full border-0 bg-transparent"
        >
          <div className="flex w-full items-center justify-center py-2 text-center">
            <ElectronicsSectionHeading
              title={label}
              as="h2"
              emphasis={id === "product-details" ? "first" : "last"}
              className="text-center text-[18px] leading-snug sm:text-[20px]"
            />
          </div>

          <div
            ref={(el) => {
              slotRefs.current[id] = el;
            }}
            data-section-tabs-slot={id}
            className="w-full border-0 bg-transparent pt-1"
          />
        </div>
      ))}
    </div>
  );
}
