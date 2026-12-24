"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Search, X } from "lucide-react";
import Link from "@/components/language/link";
import { AppImage } from "@/components/ui/app-image";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebounce } from "@/hooks/use-debounce";
import { useRouter } from "@/hooks/use-locale-navigation";
import { cn } from "@/lib/utils";

interface QuickSearchSuggestion {
  _id: string;
  slug: string;
  name?: string;
  title?: string;
  images?: string[];
}

interface MobileHeaderSearchInputProps {
  locale: string;
  placeholders: string[];
  query: string;
  onQueryChange: (value: string) => void;
  onClose: () => void;
  onSubmitQuery: (trimmed: string) => void;
}

/**
 * Inline live search field mounted directly inside Box 2 of the mobile header
 * when the shopper taps Search in Box 3 or Box 2 (never jumps away to /products).
 */
export function MobileHeaderSearchInput({
  placeholders,
  query,
  onQueryChange,
  onClose,
  onSubmitQuery,
}: MobileHeaderSearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    onSubmitQuery(trimmed);
  };

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      className="flex min-w-0 flex-1 items-center gap-2"
    >
      <Search className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder={placeholders[0] || "Search products..."}
        aria-label="Search store"
        className="w-full min-w-0 bg-transparent text-[13px] font-medium leading-none text-foreground placeholder:text-foreground/50 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      <button
        type="button"
        onClick={onClose}
        aria-label="Close search"
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-foreground/65 transition-colors hover:bg-foreground/10 hover:text-foreground"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </form>
  );
}

interface MobileHeaderSearchPopupProps {
  open: boolean;
  locale: string;
  query: string;
  surfaceStyle: CSSProperties;
  surfaceClassName: string;
  glassy: boolean;
  bgOpacity: number;
  onClose: () => void;
  onSelectQuery: (term: string) => void;
}

/**
 * Centered animated glass search popup anchored right beneath the mobile header.
 * Fetches live suggestions via `/api/products` with skeleton loading rows.
 */
export function MobileHeaderSearchPopup({
  open,
  locale,
  query,
  surfaceStyle,
  surfaceClassName,
  glassy,
  bgOpacity,
  onClose,
  onSelectQuery,
}: MobileHeaderSearchPopupProps) {
  const router = useRouter();
  const debounced = useDebounce(query.trim(), 280);
  const [results, setResults] = useState<QuickSearchSuggestion[]>([]);
  const [correctedTo, setCorrectedTo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || debounced.length < 2) {
      setResults([]);
      setCorrectedTo(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    const params = new URLSearchParams({
      search: debounced,
      limit: "6",
      page: "1",
      cardFieldsOnly: "true",
    });

    fetch(`/api/products?${params.toString()}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (controller.signal.aborted) return;
        const rows = Array.isArray(payload?.data?.data) ? payload.data.data : [];
        setResults(rows);
        setCorrectedTo(
          typeof payload?.data?.searchCorrection?.to === "string"
            ? payload.data.searchCorrection.to
            : null,
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setResults([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [open, debounced]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const trimmed = query.trim();

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="mobile-header-search-popup"
          initial={{ opacity: 0, y: -10, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.97 }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          style={surfaceStyle}
          className={cn(
            "mx-auto mt-2 w-full max-w-[440px] overflow-hidden rounded-3xl p-3 text-foreground",
            surfaceClassName,
            (glassy || bgOpacity < 100) && "backdrop-blur-2xl",
          )}
        >
          {trimmed.length < 2 ? (
            <div className="px-2 py-3 text-center text-xs text-foreground/65">
              Type at least 2 characters to search products, brands, or categories
            </div>
          ) : loading ? (
            <div className="space-y-2.5 p-1" aria-busy="true">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-3/4 rounded-full" />
                    <Skeleton className="h-2.5 w-1/2 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : results.length > 0 ? (
            <div className="space-y-1">
              {correctedTo ? (
                <p className="px-2 pb-1 text-[11px] text-foreground/65">
                  Showing results for{" "}
                  <span className="font-semibold text-foreground">{correctedTo}</span>
                </p>
              ) : null}
              <ul className="max-h-[52vh] space-y-1 overflow-y-auto">
                {results.map((item) => {
                  const title = item.name || item.title || "Product";
                  return (
                    <li key={item._id}>
                      <Link
                        href={`/${locale}/products/${item.slug}`}
                        onClick={onClose}
                        className="flex items-center gap-3 rounded-2xl p-1.5 transition-colors hover:bg-foreground/[0.06] active:scale-[0.99]"
                      >
                        <span className="relative block h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-muted/60">
                          {item.images?.[0] ? (
                            <AppImage
                              src={item.images[0]}
                              alt={title}
                              fill
                              sizes="44px"
                              className="object-cover"
                            />
                          ) : null}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
                          {title}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                onClick={() => {
                  onSelectQuery(trimmed);
                  router.push(`/${locale}/products?search=${encodeURIComponent(trimmed)}`);
                  onClose();
                }}
                className="mt-1 flex w-full items-center justify-center rounded-2xl bg-primary/10 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
              >
                View all results for &ldquo;{trimmed}&rdquo;
              </button>
            </div>
          ) : (
            <div className="space-y-2 px-2 py-3 text-center">
              <p className="text-xs text-foreground/70">
                No instant matches for &ldquo;{trimmed}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => {
                  onSelectQuery(trimmed);
                  router.push(`/${locale}/products?search=${encodeURIComponent(trimmed)}`);
                  onClose();
                }}
                className="inline-flex items-center justify-center rounded-full bg-primary/10 px-4 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
              >
                Search full catalog
              </button>
            </div>
          )}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
