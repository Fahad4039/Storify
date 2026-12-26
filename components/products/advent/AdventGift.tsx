"use client";

import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAppSettings } from "@/providers/app-settings-provider";
import { useTheme } from "@/providers/theme-provider";
import { advAsset } from "./assets";
import { currentDay, DAYS, YEAR } from "./days";
import type { AdventOrigin } from "./AdventCalendar";
import "./AdventCalendar.css";

const loadCalendar = () => import("./AdventCalendar");
const loadStage = () => import("./stage");
const AdventCalendar = lazy(loadCalendar);

const LOOP = 8;
const DISABLE_OPENING_KEY = "storify-advent-disable-opening-animation";

export interface AdventGiftProps {
  locale: string;
  /** When true, pins inline on the Carousel Gallery right-down side instead of fixed viewport corner. */
  pinned?: boolean;
  className?: string;
}

const useReducedMotionPref = () => {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduce(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);
  return reduce;
};

export function AdventGift({
  locale,
  pinned = true,
  className = "",
}: AdventGiftProps) {
  const { storeName } = useAppSettings();
  const { resolvedTheme } = useTheme();
  const brandName = storeName?.trim() || "Storify";
  const theme: "light" | "dark" = resolvedTheme === "light" ? "light" : "dark";

  const hostRef = useRef<HTMLDivElement | null>(null);
  const mediaRef = useRef<HTMLSpanElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const openingRef = useRef<Promise<any> | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const prepareRef = useRef(0);

  const [day, setDay] = useState(currentDay);
  const [video, setVideo] = useState(false);
  const [origin, setOrigin] = useState<AdventOrigin | null>(null);
  const [away, setAway] = useState(false);
  const [back, setBack] = useState(false);
  const [busy, setBusy] = useState(false);
  const [openingAnimationDisabled, setOpeningAnimationDisabled] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem(DISABLE_OPENING_KEY) === "1";
    } catch {
      return false;
    }
  });

  const reduce = useReducedMotionPref();
  const apple = useMemo(
    () =>
      typeof navigator !== "undefined" &&
      /Apple/.test(navigator.vendor || ""),
    [],
  );

  // Auto-enable looping 3D gift video when visible (unless reduced motion or saveData)
  useEffect(() => {
    if (reduce) return;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (nav.connection?.saveData) return;
    setVideo(true);
  }, [reduce]);

  useEffect(
    () => () => {
      window.clearTimeout(prepareRef.current);
      openingRef.current = null;
    },
    [],
  );

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    const update = () => {
      if (away || document.hidden) el.pause();
      else el.play?.().catch(() => {});
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, [away, video, theme]);

  const prepare = useCallback(() => {
    setDay(currentDay());
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (prepareRef.current || nav.connection?.saveData) return;
    if (!reduce) setVideo(true);
    prepareRef.current = window.setTimeout(() => {
      loadCalendar().catch(() => {});
      if (reduce || openingAnimationDisabled) return;
      loadStage()
        .then((module) => {
          module.prepareStage(theme);
        })
        .catch(() => {});
    }, 350);
  }, [reduce, openingAnimationDisabled, theme]);

  const cancelPrepare = useCallback(() => {
    window.clearTimeout(prepareRef.current);
    prepareRef.current = 0;
  }, []);

  const leave = () => {
    cancelPrepare();
  };

  const openInstantly = useCallback(() => {
    openingRef.current = null;
    cancelPrepare();
    setBusy(false);
    setOrigin((current) => current ?? { theme });
  }, [cancelPrepare, theme]);

  const openGift = async () => {
    if (origin || openingRef.current) return;
    returnFocusRef.current = buttonRef.current;
    if (reduce || openingAnimationDisabled) {
      openInstantly();
      return;
    }
    cancelPrepare();
    const request = Promise.all([loadStage(), loadCalendar()]);
    openingRef.current = request;
    setBusy(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let stageModule: any = null;
    try {
      const [module] = await request;
      if (openingRef.current !== request) return;
      if (await module.prepareStage(theme, { urgent: true }).ready) {
        stageModule = module;
      }
    } catch {
      stageModule = null;
    }
    if (openingRef.current !== request) return;
    if (!stageModule) {
      openInstantly();
      return;
    }
    openingRef.current = null;
    const media = mediaRef.current;
    if (!media) {
      openInstantly();
      return;
    }
    const rect = media.getBoundingClientRect();
    const el = videoRef.current;
    const time = el && el.readyState >= 2 ? el.currentTime % LOOP : 0;
    setBusy(false);
    setOrigin({
      rect: { x: rect.left, y: rect.top, size: rect.width },
      time,
      theme,
      stageModule,
    });
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash !== "#advent") return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    openInstantly();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.search}`,
    );
  }, [openInstantly]);

  const changeOpeningAnimation = (disabled: boolean) => {
    setOpeningAnimationDisabled(disabled);
    try {
      localStorage.setItem(DISABLE_OPENING_KEY, disabled ? "1" : "0");
    } catch {
      return;
    }
  };

  const started = useCallback(() => setAway(true), []);

  const closed = useCallback(() => {
    setOrigin(null);
    setAway(false);
    setBack(true);
    window.setTimeout(() => setBack(false), 720);
    requestAnimationFrame(() => {
      const trigger = returnFocusRef.current;
      const target =
        trigger?.isConnected && trigger !== document.body
          ? trigger
          : buttonRef.current;
      target?.focus({ preventScroll: true });
    });
  }, []);

  const poster = advAsset(`gift-${theme}.webp`);
  const showDay = day >= 1 && day <= DAYS;

  return (
    <div
      ref={hostRef}
      data-adv-theme={theme}
      className={`adv-gift${pinned ? " adv-gift--pinned" : ""}${
        away ? " is-away" : ""
      }${back ? " is-back" : ""}${busy ? " is-busy" : ""}${
        className ? ` ${className}` : ""
      }`}
    >
      <button
        ref={buttonRef}
        type="button"
        className="adv-gift-hit"
        onClick={(e) => {
          e.stopPropagation();
          void openGift();
        }}
        onPointerEnter={prepare}
        onPointerLeave={leave}
        onBlur={leave}
        onFocus={prepare}
        aria-label={`Open the ${brandName} advent calendar${
          showDay ? `, day ${day} of ${DAYS}` : ""
        }`}
        aria-haspopup="dialog"
      >
        <span ref={mediaRef} className="adv-gift-media" aria-hidden="true">
          {video && !reduce ? (
            <video
              key={theme}
              ref={videoRef}
              className="adv-gift-video"
              poster={poster}
              autoPlay
              muted
              loop
              playsInline
              disablePictureInPicture
              preload="auto"
            >
              {apple ? (
                <source
                  src={advAsset(`gift-${theme}.mov`)}
                  type='video/mp4; codecs="hvc1"'
                />
              ) : (
                <source src={advAsset(`gift-${theme}.webm`)} type="video/webm" />
              )}
            </video>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className="adv-gift-video"
              src={poster}
              alt=""
              draggable={false}
            />
          )}
        </span>
        <span className="adv-gift-label" aria-hidden="true">
          Advent Calendar {YEAR}
          {showDay && <span className="adv-gift-day">Day {day}</span>}
        </span>
      </button>
      {origin && (
        <Suspense fallback={null}>
          <AdventCalendar
            locale={locale}
            origin={origin}
            stageModule={origin.stageModule}
            openingAnimationDisabled={openingAnimationDisabled}
            onOpeningAnimationChange={changeOpeningAnimation}
            onStarted={started}
            onClosed={closed}
          />
        </Suspense>
      )}
    </div>
  );
}

export default AdventGift;
