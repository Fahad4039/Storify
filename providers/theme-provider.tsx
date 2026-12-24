"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  DEFAULT_THEME_MODE,
  isThemeMode,
  normalizeThemeMode,
  THEME_MODES,
  type ThemeMode,
} from "@/config/branding.config";

/**
 * Only "light" and "dark" exist. There is no "system" theme: the OS
 * `prefers-color-scheme` preference is never consulted, so a visitor on a
 * dark-mode machine still gets the light storefront unless the admin configured
 * dark or the visitor toggled it themselves.
 */
export type Theme = ThemeMode;

const THEME_STORAGE_KEY = "minimart-theme";

interface ThemeProviderProps {
  children: ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
  attribute?: "class" | `data-${string}`;
  enableColorScheme?: boolean;
}

interface ThemeProviderState {
  theme: Theme;
  setTheme: (theme: Theme | ((theme: Theme) => Theme)) => void;
  /** Forget this browser's choice, so the store's default applies again. */
  clearTheme: () => void;
  resolvedTheme: Theme;
  themes: readonly Theme[];
}

const THEME_CHANGE_EVENT = "minimart-theme-change";

const ThemeContext = createContext<ThemeProviderState>({
  theme: DEFAULT_THEME_MODE,
  setTheme: () => undefined,
  clearTheme: () => undefined,
  resolvedTheme: DEFAULT_THEME_MODE,
  themes: THEME_MODES,
});

/**
 * The Themes editor's preview frame shows a mode without CHANGING the
 * visitor's choice: an in-memory override that wins while it is set and is
 * never written to storage. Kept on `window` so every copy of this module in
 * the page sees the same value.
 */
const PREVIEW_OVERRIDE_KEY = "__storifyThemePreviewMode";

function readPreviewOverride(): Theme | null {
  if (typeof window === "undefined") return null;
  const value = (window as unknown as Record<string, unknown>)[PREVIEW_OVERRIDE_KEY];
  return isThemeMode(value) ? value : null;
}

/** Show `mode` in this page until cleared with null; storage is untouched. */
export function setThemePreviewOverride(mode: Theme | null) {
  if (typeof window === "undefined") return;
  const store = window as unknown as Record<string, unknown>;
  if (mode) store[PREVIEW_OVERRIDE_KEY] = mode;
  else delete store[PREVIEW_OVERRIDE_KEY];
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

function readStoredTheme(storageKey: string, fallbackTheme: Theme): Theme {
  try {
    const storedTheme = localStorage.getItem(storageKey);
    return isThemeMode(storedTheme) ? storedTheme : fallbackTheme;
  } catch {
    return fallbackTheme;
  }
}

/**
 * Drop a stored value this app no longer renders — in practice the legacy
 * `"system"` written before OS-preference mode was removed.
 *
 * Purging matters beyond normalization: `SettingsApplier` treats *any* stored
 * value as "the visitor picked this themselves" and stops applying the admin's
 * configured theme. Leaving a stale `"system"` behind would pin those visitors
 * to light even on a store the admin configured as dark.
 */
function purgeLegacyStoredTheme(storageKey: string) {
  try {
    const storedTheme = localStorage.getItem(storageKey);
    if (storedTheme !== null && !isThemeMode(storedTheme)) {
      localStorage.removeItem(storageKey);
      window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
    }
  } catch {
    // Ignore storage failures in private browsing or restricted contexts.
  }
}

function applyTheme(
  theme: Theme,
  attribute: "class" | `data-${string}`,
  enableColorScheme: boolean,
) {
  const root = document.documentElement;

  // Every write below re-styles the whole page, even one that changes nothing,
  // and this runs during hydration — so each is made only when needed.
  if (attribute === "class") {
    for (const mode of THEME_MODES) {
      if (mode !== theme && root.classList.contains(mode)) root.classList.remove(mode);
    }
    if (!root.classList.contains(theme)) root.classList.add(theme);
  } else if (root.getAttribute(attribute) !== theme) {
    root.setAttribute(attribute, theme);
  }

  if (enableColorScheme) {
    // Overrides the `color-scheme: light` <meta> from the root layout viewport
    // so native widgets (scrollbars, form controls) match a chosen dark theme.
    // Light is what the <meta> already says, so it needs no inline value.
    const colorScheme = theme === "dark" ? "dark" : "";
    if (root.style.colorScheme !== colorScheme) root.style.colorScheme = colorScheme;
  }
}

/**
 * Theme Provider
 * Provides light/dark mode without rendering a client-side script tag.
 */
export function ThemeProvider({
  children,
  defaultTheme = DEFAULT_THEME_MODE,
  storageKey = THEME_STORAGE_KEY,
  attribute = "class",
  enableColorScheme = true,
}: ThemeProviderProps) {
  const subscribeTheme = useCallback(
    (onStoreChange: () => void) => {
      const handleStoreChange = (event: Event) => {
        if (event instanceof StorageEvent && event.key !== storageKey) return;
        onStoreChange();
      };

      window.addEventListener("storage", handleStoreChange);
      window.addEventListener(THEME_CHANGE_EVENT, handleStoreChange);

      return () => {
        window.removeEventListener("storage", handleStoreChange);
        window.removeEventListener(THEME_CHANGE_EVENT, handleStoreChange);
      };
    },
    [storageKey],
  );

  const getThemeSnapshot = useCallback(
    () => readPreviewOverride() ?? readStoredTheme(storageKey, defaultTheme),
    [defaultTheme, storageKey],
  );

  const getServerThemeSnapshot = useCallback(
    () => defaultTheme,
    [defaultTheme],
  );

  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );

  const lastPointerRef = useCallback(() => {
    return (
      (window as unknown as { __storifyLastPointer?: { x: number; y: number } })
        .__storifyLastPointer ?? null
    );
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const recordPointer = (event: PointerEvent) => {
      (
        window as unknown as { __storifyLastPointer?: { x: number; y: number } }
      ).__storifyLastPointer = { x: event.clientX, y: event.clientY };
    };
    window.addEventListener("pointerdown", recordPointer, {
      capture: true,
      passive: true,
    });
    return () => {
      window.removeEventListener("pointerdown", recordPointer, {
        capture: true,
      });
    };
  }, []);

  const setTheme = useCallback(
    (value: Theme | ((theme: Theme) => Theme)) => {
      const currentTheme = readStoredTheme(storageKey, defaultTheme);
      const nextTheme = normalizeThemeMode(
        typeof value === "function" ? value(currentTheme) : value,
      );

      const commit = () => {
        try {
          localStorage.setItem(storageKey, nextTheme);
        } catch {
          // Ignore storage failures in private browsing or restricted contexts.
        }
        applyTheme(nextTheme, attribute, enableColorScheme);
        window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
      };

      if (typeof document === "undefined" || nextTheme === currentTheme) {
        commit();
        return;
      }

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

      const htmlEl = document.documentElement;
      const instantFlip = () => {
        htmlEl.classList.add("storify-theme-switching");
        commit();
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            htmlEl.classList.remove("storify-theme-switching");
          });
        });
      };

      if (prefersReduced) {
        instantFlip();
        return;
      }

      const pt = lastPointerRef();
      const x = pt ? pt.x : window.innerWidth / 2;
      const y = pt ? pt.y : window.innerHeight / 2;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      );

      const startViewTransition = (
        document as unknown as {
          startViewTransition?: (cb: () => void) => {
            ready: Promise<void>;
            finished: Promise<void>;
          };
        }
      ).startViewTransition;

      // Real circular expanding reveal from the tapped button — now lag-free because
      // universal `* { transition-duration: 0.3s }` was removed and `.storify-theme-switching`
      // prevents any competing CSS transitions during the single snapshot swap.
      if (typeof startViewTransition === "function") {
        try {
          htmlEl.classList.add("storify-theme-switching");
          const transition = startViewTransition.call(document, () => {
            commit();
          });
          void transition.ready
            .then(() => {
              htmlEl.animate(
                {
                  clipPath: [
                    `circle(0px at ${x}px ${y}px)`,
                    `circle(${endRadius}px at ${x}px ${y}px)`,
                  ],
                },
                {
                  duration: 640,
                  easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                  pseudoElement: "::view-transition-new(root)",
                },
              );
            })
            .catch(() => {
              // Ignore aborted transitions
            });
          void transition.finished
            .catch(() => {})
            .finally(() => {
              htmlEl.classList.remove("storify-theme-switching");
            });
          return;
        } catch {
          htmlEl.classList.remove("storify-theme-switching");
        }
      }

      // Fallback for browsers without View Transitions API: instant flip + GPU radial wave
      instantFlip();
      if (typeof document.body !== "undefined") {
        try {
          const diameter = Math.ceil(endRadius * 2);
          const overlay = document.createElement("div");
          overlay.setAttribute("aria-hidden", "true");
          overlay.style.cssText =
            "position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:99999;";
          const wave = document.createElement("div");
          wave.className = "storify-theme-ripple-wave";
          wave.style.left = `${x}px`;
          wave.style.top = `${y}px`;
          wave.style.width = `${diameter}px`;
          wave.style.height = `${diameter}px`;
          wave.style.background =
            nextTheme === "dark"
              ? "radial-gradient(circle, rgba(99,102,241,0.45) 0%, rgba(15,23,42,0.55) 65%, transparent 100%)"
              : "radial-gradient(circle, rgba(251,191,36,0.42) 0%, rgba(255,255,255,0.6) 65%, transparent 100%)";
          overlay.appendChild(wave);
          document.body.appendChild(overlay);
          window.setTimeout(() => overlay.remove(), 480);
        } catch {
          // Ignore
        }
      }
    },
    [attribute, defaultTheme, enableColorScheme, lastPointerRef, storageKey],
  );

  const clearTheme = useCallback(() => {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage failures in private browsing or restricted contexts.
    }
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }, [storageKey]);

  useEffect(() => {
    purgeLegacyStoredTheme(storageKey);
  }, [storageKey]);

  useEffect(() => {
    applyTheme(theme, attribute, enableColorScheme);
  }, [attribute, enableColorScheme, theme]);

  const value = useMemo<ThemeProviderState>(
    () => ({
      theme,
      setTheme,
      clearTheme,
      // Kept as a distinct field so callers reading `resolvedTheme` keep
      // working; with no system mode it is always the selected theme.
      resolvedTheme: theme,
      themes: THEME_MODES,
    }),
    [clearTheme, setTheme, theme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Hook matching the subset of next-themes used by this app.
 */
export function useTheme() {
  return useContext(ThemeContext);
}

/**
 * Hook to access and control the current theme
 */
export function useAppTheme() {
  const { theme, setTheme, resolvedTheme, themes } = useTheme();

  return {
    theme,
    setTheme,
    resolvedTheme,
    themes,
    isDark: resolvedTheme === "dark",
    isLight: resolvedTheme === "light",
    toggleTheme: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
  };
}
