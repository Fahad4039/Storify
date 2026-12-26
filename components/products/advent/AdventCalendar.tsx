"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Calendar,
  Check,
  Gift,
  Lock,
  Settings,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAppSettings } from "@/providers/app-settings-provider";
import { useCurrency } from "@/providers/currency-provider";
import {
  DAYS,
  LAYOUT_NARROW,
  LAYOUT_WIDE,
  YEAR,
  areas,
  currentDay,
  dateLabel,
  monthName,
  nextUnlock,
  readOpened,
  spanOf,
  weekdayOf,
  writeOpened,
} from "./days";
import { advAsset } from "./assets";
import { meltDoor } from "./melt";

export interface DailyProductSummary {
  id: string;
  name: string;
  slug: string;
  price: number;
  comparePrice?: number;
  image: string;
}

interface DailyGiftDayPayload {
  day: number;
  points: number;
  unlocked: boolean;
  claimed: boolean;
  product: DailyProductSummary | null;
}

interface DailyGiftApiPayload {
  year: number;
  month: number;
  today: number;
  daysInMonth: number;
  isAuthenticated: boolean;
  days: DailyGiftDayPayload[];
}

interface ClaimResult {
  day: number;
  points: number;
  pointsCredited: number;
  alreadyClaimed: boolean;
  requiresSignIn: boolean;
  product: DailyProductSummary | null;
}

interface DoorTitle {
  title: string;
  short?: string;
  note?: string;
  product?: DailyProductSummary | null;
}

export interface AdventOrigin {
  rect?: { x: number; y: number; size: number };
  time?: number;
  theme: "light" | "dark";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  stageModule?: any;
}

interface AdventCalendarProps {
  locale: string;
  origin: AdventOrigin;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  stageModule?: any;
  onStarted?: () => void;
  onClosed: () => void;
  openingAnimationDisabled: boolean;
  onOpeningAnimationChange: (disabled: boolean) => void;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (t: number) => {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
};
const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
const pad = (n: number) => String(n).padStart(2, "0");
const INTRO_KEY = `storify-advent-${YEAR}-intro`;

const readIntro = () => {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(INTRO_KEY) === "1";
  } catch {
    return false;
  }
};

const writeIntro = () => {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(INTRO_KEY, "1");
  } catch {
    return;
  }
};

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

const neighbour = (layout: number[][], day: number, key: string) => {
  const stepMap: Record<string, [number, number]> = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
  };
  const step = stepMap[key];
  if (!step) return null;
  let row = layout.findIndex((cells) => cells.includes(day));
  let col = layout[row].indexOf(day);
  for (;;) {
    row += step[0];
    col += step[1];
    if (
      row < 0 ||
      row >= layout.length ||
      col < 0 ||
      col >= layout[0].length
    ) {
      return null;
    }
    const next = layout[row][col];
    if (next && next !== day) return next;
  }
};

const useCountdown = (target: Date | null) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!target) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [target]);
  if (!target) return null;
  const left = Math.max(0, Math.floor((target.getTime() - now) / 1000));
  return {
    d: Math.floor(left / 86400),
    h: Math.floor((left % 86400) / 3600),
    m: Math.floor((left % 3600) / 60),
    s: left % 60,
  };
};

const Info = ({
  today,
  message,
  theme,
  register,
}: {
  today: number;
  message: string;
  theme: "light" | "dark";
  register: (el: HTMLDivElement | null) => void;
}) => {
  const [target] = useState(nextUnlock);
  const left = useCountdown(target);
  const label =
    message ||
    (today <= 0
      ? "First door opens in"
      : today >= DAYS
        ? "All doors are open"
        : "Next door opens in");
  return (
    <div ref={register} className="adv-info" style={{ gridArea: "info" }}>
      <div className="adv-info-text">
        <span className="adv-info-label" aria-live="polite">
          {label}
        </span>
        {left ? (
          <span
            className="adv-count"
            aria-label={`${left.d} days ${left.h} hours ${left.m} minutes`}
          >
            {left.d > 0 && (
              <span className="adv-count-unit">
                <span className="adv-count-num">{left.d}</span>d
              </span>
            )}
            <span className="adv-count-unit">
              <span className="adv-count-num">{pad(left.h)}</span>h
            </span>
            <span className="adv-count-unit">
              <span className="adv-count-num">{pad(left.m)}</span>m
            </span>
            <span className="adv-count-unit">
              <span className="adv-count-num">{pad(left.s)}</span>s
            </span>
          </span>
        ) : (
          <span className="adv-count">
            <span className="adv-count-num">All Unlocked</span>
          </span>
        )}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="adv-info-gift"
        src={advAsset(`gift-${theme}.webp`)}
        alt=""
        draggable={false}
      />
    </div>
  );
};

const Door = ({
  day,
  delay,
  state,
  opened,
  title,
  wide,
  ready,
  reduce,
  theme,
  onPick,
  onKeyDown,
  register,
}: {
  day: number;
  delay: number;
  state: "locked" | "today" | "past";
  opened: boolean;
  title?: DoorTitle;
  wide: boolean;
  ready: boolean;
  reduce: boolean;
  theme: "light" | "dark";
  onPick: (day: number) => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>, day: number) => void;
  register: (el: HTMLButtonElement | null) => void;
}) => {
  const hero = day === DAYS;
  const label = state === "today" ? "Today" : hero ? "Grand Gift" : weekdayOf(day);
  const doorRef = useRef<HTMLButtonElement | null>(null);
  const leafRef = useRef<HTMLSpanElement | null>(null);
  const wasOpened = useRef(opened);
  const [melted, setMelted] = useState(opened);

  useEffect(() => {
    const before = wasOpened.current;
    wasOpened.current = opened;
    if (!opened || before || !ready) return undefined;
    const door = doorRef.current;
    const leaf = leafRef.current;
    if (!door || !leaf || reduce) {
      setMelted(true);
      return undefined;
    }
    return meltDoor(door, leaf, {
      seed: day * 7 + 3,
      duration: hero ? 1900 : 1500,
      frost: theme === "light" ? "#cdd6e6" : "#eef3ff",
      onDone: () => setMelted(true),
    });
  }, [opened, ready, day, hero, theme, reduce]);

  return (
    <button
      ref={(el) => {
        doorRef.current = el;
        register(el);
      }}
      type="button"
      className={`adv-door adv-door--${state}${hero ? " adv-door--hero" : ""}${
        wide ? " adv-door--wide" : ""
      }${opened && ready ? " is-open" : ""}${melted ? " is-melted" : ""}`}
      style={{ gridArea: `d${day}`, "--d": `${delay}ms` } as CSSProperties}
      aria-label={
        state === "locked"
          ? `Day ${day}, opens ${dateLabel(day)}`
          : opened && title
            ? `Day ${day}: ${title.title}${title.note ? `, ${title.note}` : ""}`
            : `Day ${day}`
      }
      aria-pressed={state === "locked" ? undefined : opened}
      onClick={() => onPick(day)}
      onKeyDown={(event) => onKeyDown(event, day)}
    >
      <span className="adv-door-inside">
        <span className="adv-inside-top">
          <span className="adv-inside-num">{day}</span>
          <span className="adv-inside-icon">
            <span className="adv-inside-glyph">
              <Gift size={hero ? 22 : 15} strokeWidth={1.7} />
            </span>
            <span className="adv-inside-arrow">
              <ArrowUpRight size={hero ? 24 : 16} strokeWidth={1.8} />
            </span>
          </span>
        </span>
        <span className={`adv-inside-bottom${title?.note ? " has-note" : ""}`}>
          <span className="adv-inside-title">
            {title?.short || title?.title || "Daily Gift"}
          </span>
          {title?.note && <span className="adv-inside-note">{title.note}</span>}
        </span>
      </span>
      <span ref={leafRef} className="adv-door-leaf">
        <span className="adv-door-face">
          {hero && (
            <span className="adv-door-fx" aria-hidden="true">
              <span className="adv-glow" />
              <span className="adv-dust" />
              <span className="adv-dust adv-dust--far" />
            </span>
          )}
          <span className="adv-door-content">
            <span className="adv-num">{day}</span>
            <span className="adv-meta">{label}</span>
            {state === "locked" ? (
              <span className="adv-lock">
                <Lock size={14} strokeWidth={1.8} />
              </span>
            ) : (
              <span className="adv-go">
                <ArrowUpRight size={hero ? 24 : 16} strokeWidth={1.8} />
              </span>
            )}
          </span>
        </span>
        <span className="adv-door-back" />
      </span>
    </button>
  );
};

export default function AdventCalendar({
  locale,
  origin,
  stageModule,
  onStarted,
  onClosed,
  openingAnimationDisabled,
  onOpeningAnimationChange,
}: AdventCalendarProps) {
  const { storeName } = useAppSettings();
  const { formatPrice } = useCurrency();
  const brandName = storeName?.trim() || "Storify";
  const router = useRouter();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const headRef = useRef<HTMLElement | null>(null);
  const infoRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const settingsRef = useRef<HTMLDivElement | null>(null);
  const settingsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const switchRef = useRef<HTMLButtonElement | null>(null);
  const tileRefs = useRef<Array<HTMLButtonElement | null>>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const stageRef = useRef<any>(null);
  const rafRef = useRef(0);

  const [narrow] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 860 : false,
  );
  const [today, setToday] = useState(currentDay);
  const [quick] = useState(readIntro);
  const skipRef = useRef(false);
  const [opened, setOpened] = useState<Set<number>>(readOpened);
  const [titles, setTitles] = useState<Record<number, DoorTitle>>({});
  const [activeReward, setActiveReward] = useState<ClaimResult | null>(null);
  const [ready, setReady] = useState(false);
  const [closing, setClosing] = useState(false);
  const [message, setMessage] = useState("");
  const [shared, setShared] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [plain, setPlain] = useState(false);
  const reduce = useReducedMotionPref();
  const layout = narrow ? LAYOUT_NARROW : LAYOUT_WIDE;
  const theme = origin.theme;

  // Fetch real daily gift products & points from Storify API
  useEffect(() => {
    let active = true;
    fetch("/api/advent/daily-gift", { credentials: "same-origin" })
      .then((res) => res.json())
      .then((json: { success?: boolean; data?: DailyGiftApiPayload }) => {
        if (!active || !json?.success || !json.data) return;
        const payload = json.data;
        setToday(Math.min(DAYS, Math.max(1, payload.today)));

        const nextTitles: Record<number, DoorTitle> = {};
        const claimedSet = new Set<number>(readOpened());
        for (const item of payload.days) {
          if (item.day > DAYS) continue;
          if (item.claimed) claimedSet.add(item.day);
          nextTitles[item.day] = {
            title: item.product?.name || `Day ${item.day} Gift`,
            short: item.product?.name || `Day ${item.day} Gift`,
            note: `+${item.points} pts`,
            product: item.product,
          };
        }
        setTitles(nextTitles);
        setOpened(claimedSet);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const days = useMemo(
    () =>
      Array.from({ length: DAYS }, (_, i) => {
        const day = i + 1;
        const state: "locked" | "today" | "past" =
          day > today ? "locked" : day === today ? "today" : "past";
        return { day, state };
      }),
    [today],
  );

  const reveal = useCallback((t: number, pop: number, end: number) => {
    const panel = panelRef.current;
    if (panel) {
      panel.style.setProperty("--adv-s", smooth((t - pop - 0.2) / 0.55).toFixed(3));
      panel.style.setProperty(
        "--adv-sc",
        (0.95 + 0.05 * easeOut((t - pop - 0.2) / 0.7)).toFixed(4),
      );
    }
    const h = clamp01((t - end + 0.6) / 0.55);
    [headRef.current, infoRef.current].forEach((el, k) => {
      if (!el) return;
      const v = clamp01(h * 1.15 - k * 0.15);
      el.style.opacity = smooth(v).toFixed(3);
      el.style.transform = `translateY(${((1 - easeOut(v)) * 8).toFixed(2)}px)`;
    });
    if (backdropRef.current) {
      backdropRef.current.style.opacity = smooth(t / 0.6).toFixed(3);
    }
  }, []);

  const releaseStage = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    if (stageRef.current) {
      stageModule?.disposeStage(stageRef.current);
      stageRef.current = null;
    }
  }, [stageModule]);

  useLayoutEffect(() => {
    document.documentElement.classList.add("adv-locked");
    const finishPlain = () => {
      setPlain(true);
      reveal(99, 0, 0);
      setReady(true);
      onStarted?.();
    };
    const stage = !reduce && stageModule ? stageModule.takeStage(theme) : null;
    if (!stage || !rootRef.current || !gridRef.current || !origin.rect) {
      finishPlain();
      return releaseStage;
    }
    stageRef.current = stage;
    const { gift, opening, canvas } = stage;
    const THREE = gift.THREE;
    const box = rootRef.current.getBoundingClientRect();
    const width = box.width;
    const height = box.height;
    rootRef.current.appendChild(canvas);
    gift.getRenderer().setSize(width, height, false);
    const grid = gridRef.current.getBoundingClientRect();
    const center = [
      grid.left + grid.width / 2 - box.left,
      grid.top + grid.height / 2 - box.top,
    ];
    const size = Math.max(
      300,
      Math.min(720, Math.min(width, height) * (width < 720 ? 0.98 : 0.78)),
    );
    const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    const tiles = tileRefs.current
      .filter((el): el is HTMLButtonElement => Boolean(el))
      .map((el) => {
        const r = el.getBoundingClientRect();
        const face = el.querySelector(".adv-door-face");
        const texture = new THREE.CanvasTexture(
          stageModule.drawTileFace(el, pixelRatio),
        );
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        return {
          cx: r.left + r.width / 2 - box.left,
          cy: r.top + r.height / 2 - box.top,
          w: r.width,
          h: r.height,
          radius: face
            ? parseFloat(getComputedStyle(face).borderTopLeftRadius) || 14
            : 14,
          texture,
        };
      });
    opening.start({
      width,
      height,
      time: origin.time ?? 0,
      from: {
        ...origin.rect,
        x: origin.rect.x - box.left,
        y: origin.rect.y - box.top,
      },
      to: { x: center[0] - size / 2, y: center[1] - size / 2, size },
      center,
      tiles,
    });
    const { OPEN_END, TIMES } = stageModule;
    try {
      opening.render(0);
    } catch {
      releaseStage();
      finishPlain();
      return releaseStage;
    }
    reveal(0, TIMES.pop, OPEN_END);
    let time = 0;
    let last = 0;
    let started = false;
    const tick = (now: number) => {
      if (!started) {
        started = true;
        onStarted?.();
      }
      const dt = last ? Math.min(0.034, (now - last) / 1000) : 0;
      last = now;
      const rush =
        quick && time > TIMES.fly - 0.05 && time < TIMES.pop - 0.06 ? 3.2 : 1;
      time += dt * (skipRef.current ? 4.5 : rush);
      const t = Math.min(time, OPEN_END);
      opening.render(t);
      reveal(t, TIMES.pop, OPEN_END);
      if (time >= OPEN_END) {
        setReady(true);
        writeIntro();
        window.setTimeout(releaseStage, 520);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return releaseStage;
  }, [onStarted, origin, quick, reduce, releaseStage, reveal, stageModule, theme]);

  useEffect(() => {
    if (ready) closeRef.current?.focus({ preventScroll: true });
  }, [ready]);

  const close = useCallback(() => {
    if (closing) return;
    setClosing(true);
    releaseStage();
    const panel = panelRef.current;
    if (panel && origin.rect && !plain) {
      const box = panel.getBoundingClientRect();
      const x =
        origin.rect.x + origin.rect.size / 2 - (box.left + box.width / 2);
      const y =
        origin.rect.y + origin.rect.size * 0.56 - (box.top + box.height / 2);
      panel.style.setProperty("--adv-exit-x", `${x.toFixed(1)}px`);
      panel.style.setProperty("--adv-exit-y", `${y.toFixed(1)}px`);
    }
    if (backdropRef.current) backdropRef.current.style.opacity = "0";
    window.setTimeout(
      () => {
        document.documentElement.classList.remove("adv-locked");
        onClosed();
      },
      plain ? 240 : 300,
    );
  }, [closing, onClosed, origin.rect, plain, releaseStage]);

  const skip = useCallback(() => {
    if (!ready) skipRef.current = true;
  }, [ready]);

  const dismiss = useCallback(() => {
    if (ready) close();
    else skip();
  }, [close, ready, skip]);

  useEffect(() => {
    if (!settingsOpen) return undefined;
    switchRef.current?.focus({ preventScroll: true });
    const dismissOutside = (event: Event) => {
      if (!settingsRef.current?.contains(event.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
    };
  }, [settingsOpen]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        if (settingsOpen) {
          setSettingsOpen(false);
          settingsTriggerRef.current?.focus({ preventScroll: true });
          return;
        }
        close();
        return;
      }
      if (!ready && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        skip();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = [
        ...panelRef.current.querySelectorAll<HTMLButtonElement>(
          "button:not([disabled])",
        ),
      ].filter(
        (el) =>
          el.offsetParent !== null &&
          getComputedStyle(el).visibility !== "hidden",
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          !panelRef.current.contains(document.activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          !panelRef.current.contains(document.activeElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, ready, settingsOpen, skip]);

  const lead = Math.min(DAYS, Math.max(1, today));
  const delayOf = (day: number) =>
    Math.round(
      60 + 420 * (1 - Math.pow(1 - Math.abs(day - lead) / (DAYS - 1), 2)),
    );

  const moveFocus = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, day: number) => {
      const next = neighbour(layout, day, event.key);
      if (!next) return;
      event.preventDefault();
      tileRefs.current[next - 1]?.focus();
    },
    [layout],
  );

  useEffect(() => {
    if (!message) return undefined;
    const id = window.setTimeout(() => setMessage(""), 2600);
    return () => window.clearTimeout(id);
  }, [message]);

  useEffect(() => {
    if (!shared) return undefined;
    const id = window.setTimeout(() => setShared(false), 2000);
    return () => window.clearTimeout(id);
  }, [shared]);

  const share = useCallback(async () => {
    const shareUrl =
      typeof window !== "undefined" ? `${window.location.href.split("#")[0]}#advent` : "";
    const data = {
      title: `${brandName} Daily Gift Calendar`,
      text: "Open a new gift door every day for daily products and free points.",
      url: shareUrl,
    };
    try {
      if (
        navigator.share &&
        window.matchMedia?.("(pointer: coarse)").matches
      ) {
        await navigator.share(data);
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setShared(true);
    } catch {
      return;
    }
  }, [brandName]);

  const claimDayGift = useCallback(async (day: number) => {
    try {
      const res = await fetch("/api/advent/daily-gift", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ day }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        data?: ClaimResult;
        error?: string;
      };
      if (json?.success && json.data) {
        setActiveReward(json.data);
        setTitles((current) => ({
          ...current,
          [day]: {
            title: json.data?.product?.name || `Day ${day} Gift`,
            short: json.data?.product?.name || `Day ${day} Gift`,
            note: `+${json.data?.points ?? 0} pts`,
            product: json.data?.product,
          },
        }));
        if (json.data.pointsCredited > 0) {
          toast.success(`+${json.data.pointsCredited} free points added to your account!`);
        } else if (json.data.requiresSignIn) {
          toast.info(`Sign in to claim your +${json.data.points} free daily points!`);
        }
      }
    } catch {
      // Keep UI responsive even on transient network error
    }
  }, []);

  const pick = (day: number) => {
    if (!ready || closing) return;
    if (day > today) {
      setMessage("This door isn't open yet.");
      const el = tileRefs.current[day - 1];
      el?.classList.remove("is-shaking");
      void el?.offsetWidth;
      el?.classList.add("is-shaking");
      return;
    }
    if (opened.has(day)) {
      const info = titles[day];
      if (info?.product?.slug) {
        close();
        router.push(`/${locale}/products/${info.product.slug}`);
        return;
      }
      void claimDayGift(day);
      return;
    }
    setOpened((current) => {
      const next = new Set(current);
      next.add(day);
      writeOpened(next);
      return next;
    });
    void claimDayGift(day);
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={rootRef}
      data-adv-theme={theme}
      className={`adv-overlay${ready ? " is-ready" : ""}${
        plain ? " is-reduced" : ""
      }${closing ? " is-leaving" : ""}`}
    >
      <div ref={backdropRef} className="adv-backdrop" onClick={dismiss} />
      <div
        className="adv-scene"
        onClick={(event) => event.target === event.currentTarget && dismiss()}
      >
        <div
          ref={panelRef}
          className={`adv-panel${narrow ? " is-narrow" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="adv-title"
          aria-describedby="adv-lede"
        >
          <div className="adv-surface" />
          <header ref={headRef} className="adv-head">
            <div className="adv-titles">
              <p className="adv-eyebrow">
                <Calendar size={15} strokeWidth={1.7} aria-hidden="true" />
                {monthName()} 1–{DAYS}, {YEAR}
              </p>
              <h2 id="adv-title" className="adv-title">
                {brandName} Advent Calendar
              </h2>
              <p id="adv-lede" className="adv-lede">
                A new door opens every day — reveal a daily product pick and claim free points.
              </p>
            </div>
            <div className="adv-actions">
              <button
                type="button"
                className="adv-action"
                onClick={share}
                aria-label={shared ? "Link copied" : "Share calendar"}
              >
                {shared ? (
                  <Check size={15} strokeWidth={1.8} />
                ) : (
                  <Share2 size={15} strokeWidth={1.8} />
                )}
                <span>{shared ? "Link copied" : "Share"}</span>
              </button>
              <div className="adv-settings" ref={settingsRef}>
                <button
                  ref={settingsTriggerRef}
                  type="button"
                  className="adv-action adv-action--icon"
                  aria-label="Calendar settings"
                  title="Calendar settings"
                  aria-expanded={settingsOpen}
                  aria-controls="adv-settings-panel"
                  disabled={!ready}
                  onClick={() => setSettingsOpen((open) => !open)}
                >
                  <Settings size={17} strokeWidth={1.8} />
                </button>
                <div
                  id="adv-settings-panel"
                  className="adv-settings-panel"
                  hidden={!settingsOpen}
                >
                  <button
                    ref={switchRef}
                    type="button"
                    role="switch"
                    aria-checked={openingAnimationDisabled}
                    className="adv-settings-option"
                    onClick={() =>
                      onOpeningAnimationChange(!openingAnimationDisabled)
                    }
                  >
                    Disable opening animation
                    <span className="adv-switch-track" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <button
                ref={closeRef}
                type="button"
                className="adv-action adv-action--icon"
                onClick={close}
                aria-label="Close the advent calendar"
              >
                <X size={16} strokeWidth={1.8} />
              </button>
            </div>
          </header>

          {activeReward && (
            <div className="adv-reward-bar">
              <div className="adv-reward-left">
                {activeReward.product?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activeReward.product.image}
                    alt={activeReward.product.name}
                    className="adv-reward-thumb"
                  />
                ) : (
                  <span className="adv-reward-thumb adv-reward-thumb--fallback">
                    <Gift size={18} />
                  </span>
                )}
                <div className="adv-reward-copy">
                  <span className="adv-reward-kicker">
                    <Sparkles size={12} />
                    Day {activeReward.day} Unlocked ·{" "}
                    {activeReward.pointsCredited > 0
                      ? `+${activeReward.pointsCredited} Free Points Credited`
                      : activeReward.alreadyClaimed
                        ? `+${activeReward.points} pts Already Claimed`
                        : activeReward.requiresSignIn
                          ? `Sign in to claim +${activeReward.points} pts`
                          : `+${activeReward.points} pts`}
                  </span>
                  <span className="adv-reward-title">
                    {activeReward.product?.name || "Daily Mystery Gift"}
                    {activeReward.product
                      ? ` · ${formatPrice(activeReward.product.price)}`
                      : ""}
                  </span>
                </div>
              </div>
              {activeReward.product?.slug && (
                <button
                  type="button"
                  className="adv-reward-cta"
                  onClick={() => {
                    const slug = activeReward.product?.slug;
                    close();
                    if (slug) router.push(`/${locale}/products/${slug}`);
                  }}
                >
                  View Product
                  <ArrowUpRight size={14} />
                </button>
              )}
            </div>
          )}

          <div className="adv-well">
            <div
              ref={gridRef}
              className="adv-grid"
              style={{
                gridTemplateAreas: areas(layout),
                gridTemplateColumns: `repeat(${layout[0].length}, minmax(0, 1fr))`,
                gridTemplateRows: narrow
                  ? `auto repeat(${layout.length - 1}, var(--adv-row))`
                  : `repeat(${layout.length}, var(--adv-row))`,
              }}
            >
              <Info
                today={today}
                message={message}
                theme={theme}
                register={(el) => {
                  infoRef.current = el;
                }}
              />
              {days.map(({ day, state }) => (
                <Door
                  key={day}
                  day={day}
                  delay={delayOf(day)}
                  state={state}
                  opened={opened.has(day)}
                  title={titles[day]}
                  wide={spanOf(layout, day).cols > 1}
                  ready={ready}
                  reduce={reduce}
                  theme={theme}
                  onPick={pick}
                  onKeyDown={moveFocus}
                  register={(el) => {
                    tileRefs.current[day - 1] = el;
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
