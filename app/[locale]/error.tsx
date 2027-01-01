"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { usePathname } from "@/hooks/use-locale-navigation";
import { useTranslations } from "next-intl";
import { ErrorFallback } from "@/components/errors/error-fallback";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations();
  const params = useParams();
  const pathname = usePathname();
  const locale = typeof params?.locale === "string" ? params.locale : "en";
  const [isOffline, setIsOffline] = React.useState(
    typeof navigator !== "undefined" ? !navigator.onLine : false,
  );

  const isTransientNetworkError = React.useMemo(() => {
    const message = String(error?.message || "");
    return (
      isOffline ||
      /failed to fetch/i.test(message) ||
      /load failed/i.test(message) ||
      /networkerror/i.test(message) ||
      /network request failed/i.test(message) ||
      /aborted/i.test(message) ||
      /fetch failed/i.test(message) ||
      /unexpected end of/i.test(message)
    );
  }, [error?.message, isOffline]);

  const shouldHardReload = React.useMemo(() => {
    const message = String(error?.message || "");
    return (
      /module factory is not available/i.test(message) ||
      /chunkloaderror/i.test(message) ||
      /loading chunk/i.test(message) ||
      /failed to fetch dynamically imported module/i.test(message)
    );
  }, [error?.message]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const handleOnline = () => {
      setIsOffline(false);
      reset();
    };
    const handleOffline = () => setIsOffline(true);
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && navigator.onLine && isTransientNetworkError) {
        reset();
      }
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [isTransientNetworkError, reset]);

  // Auto-recover silently once on transient network/tab-resume hiccups when back online
  React.useEffect(() => {
    if (!isTransientNetworkError || typeof window === "undefined") return;
    if (!navigator.onLine) return;
    const key = `net-recover-once:${pathname}`;
    try {
      if (sessionStorage.getItem(key) === "1") return;
      sessionStorage.setItem(key, "1");
    } catch {
      // ignore
    }
    const timer = window.setTimeout(() => {
      reset();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [isTransientNetworkError, pathname, reset]);

  React.useEffect(() => {
    if (!shouldHardReload) return;
    if (typeof window === "undefined") return;
    const key = `hard-reload-once:${pathname}`;
    try {
      if (sessionStorage.getItem(key) === "1") return;
      sessionStorage.setItem(key, "1");
      window.location.reload();
    } catch {
      window.location.reload();
    }
  }, [pathname, shouldHardReload]);

  return (
    <ErrorFallback
      title={
        isTransientNetworkError
          ? isOffline
            ? "You are offline"
            : "Connection interrupted"
          : t("errors.serverError")
      }
      description={
        isTransientNetworkError
          ? "Your internet connection paused briefly. Tap retry or wait a moment — we will reconnect automatically."
          : t("errors.serverErrorDescription")
      }
      homeLabel={t("common.home")}
      retryLabel={t("common.tryAgain")}
      homeHref="/"
      error={error}
      onRetry={() => {
        if (shouldHardReload && typeof window !== "undefined") {
          window.location.reload();
          return;
        }
        reset();
      }}
      locale={locale}
      route={pathname}
    />
  );
}
