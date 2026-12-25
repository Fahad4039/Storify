"use client";

import { useEffect } from "react";

/**
 * When an account sub-page is opened inside the Account Overview bottom-sheet
 * popup iframe, mark the document so storefront chrome and duplicate sidebars
 * stay hidden automatically.
 */
export function AccountEmbedGuard() {
  useEffect(() => {
    try {
      if (window.self !== window.top) {
        document.documentElement.dataset.accountEmbed = "true";
      }
    } catch {
      document.documentElement.dataset.accountEmbed = "true";
    }
    return () => {
      delete document.documentElement.dataset.accountEmbed;
    };
  }, []);

  return null;
}
