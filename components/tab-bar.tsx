"use client";

/**
 * TabBar, adapted from Motion Brew (https://motion-brew.com/components/tab-bar)
 *
 * MIT License, Copyright (c) 2026 Md Eftakher.
 * Animated icons adapted from lucide-animated (https://lucide-animated.com),
 * MIT License, Copyright (c) 2024-2026 pqoqubbw. Icon shapes from Lucide (ISC).
 *
 * Extended for Storify with dark/light mode, glassy option, size presets,
 * custom icon library fallback, and optional avatar rendering while keeping
 * the exact Motion Brew physics, layoutId pill/disc/dot, wiggle, and ripple.
 */

import * as React from "react";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  type Transition,
  useAnimation,
  useInView,
  useReducedMotion,
  type Variants,
} from "motion/react";
import { cn } from "@/lib/utils";
import {
  IconLibraryGlyph,
  type IconLibraryKey,
} from "@/lib/site-config/icon-library";
import type {
  BottomBarColorMode,
  BottomBarSize,
  BottomBarVariant,
} from "@/lib/site-config/bottom-bar-config";

interface AnimatedIconHandle {
  startAnimation: () => void;
  stopAnimation: () => void;
}

interface AnimatedIconProps extends React.HTMLAttributes<HTMLSpanElement> {
  size?: number;
  active?: boolean;
  strokeWidth?: number | string;
}

function useAnimatedIconHost(
  active: boolean | undefined,
  onStart: () => void,
  onStop: () => void,
) {
  const wrap = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const [hosted, setHosted] = useState(false);

  useEffect(() => {
    if (reduced) {
      setHosted(true);
      return;
    }
    if (active !== undefined) {
      setHosted(true);
      if (active) onStart();
      else onStop();
      return;
    }
    const host = wrap.current?.parentElement?.closest<HTMLElement>(
      "button, a, [role=button], [role=menuitem], [role=tab], [role=switch], [role=radio], label",
    );
    setHosted(!!host);
    if (!host) return;
    host.addEventListener("pointerenter", onStart);
    host.addEventListener("pointerleave", onStop);
    return () => {
      host.removeEventListener("pointerenter", onStart);
      host.removeEventListener("pointerleave", onStop);
    };
  }, [active, reduced, onStart, onStop]);

  return { wrap, hosted };
}

const ChartPieIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  ({ onMouseEnter, onMouseLeave, className, size, active, style, strokeWidth, ...props }, ref) => {
    const controls = useAnimation();
    const isControlledRef = useRef(false);
    useImperativeHandle(ref, () => {
      isControlledRef.current = true;
      return {
        startAnimation: () => controls.start("animate"),
        stopAnimation: () => controls.start("normal"),
      };
    });
    const start = useCallback(() => { void controls.start("animate"); }, [controls]);
    const stop = useCallback(() => { void controls.start("normal"); }, [controls]);
    const { wrap, hosted } = useAnimatedIconHost(active, start, stop);

    return (
      <span
        ref={wrap}
        className={cn("inline-grid size-6 shrink-0 place-items-center align-middle [&>svg]:size-full", className)}
        style={size ? { width: size, height: size, ...style } : style}
        onMouseEnter={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseEnter?.(e); else start(); }}
        onMouseLeave={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseLeave?.(e); else stop(); }}
        {...props}
      >
        <svg fill="none" height={size} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth ?? 2} viewBox="0 0 24 24" width={size}>
          <motion.path
            animate={controls}
            d="M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z"
            transition={{ type: "spring", stiffness: 250, damping: 15, bounce: 0.6 }}
            variants={{ normal: { translateX: 0, translateY: 0 }, animate: { translateX: 1.1, translateY: -1.1 } }}
          />
          <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
        </svg>
      </span>
    );
  },
);
ChartPieIcon.displayName = "ChartPieIcon";

const HistoryIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  ({ onMouseEnter, onMouseLeave, className, size, active, style, strokeWidth, ...props }, ref) => {
    const controls = useAnimation();
    const isControlledRef = useRef(false);
    useImperativeHandle(ref, () => {
      isControlledRef.current = true;
      return {
        startAnimation: () => controls.start("animate"),
        stopAnimation: () => controls.start("normal"),
      };
    });
    const start = useCallback(() => { void controls.start("animate"); }, [controls]);
    const stop = useCallback(() => { void controls.start("normal"); }, [controls]);
    const { wrap, hosted } = useAnimatedIconHost(active, start, stop);

    return (
      <span
        ref={wrap}
        className={cn("inline-grid size-6 shrink-0 place-items-center align-middle [&>svg]:size-full", className)}
        style={size ? { width: size, height: size, ...style } : style}
        onMouseEnter={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseEnter?.(e); else start(); }}
        onMouseLeave={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseLeave?.(e); else stop(); }}
        {...props}
      >
        <svg fill="none" height={size} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth ?? 2} viewBox="0 0 24 24" width={size}>
          <motion.g animate={controls} transition={{ type: "spring", stiffness: 250, damping: 25 }} variants={{ normal: { rotate: "0deg" }, animate: { rotate: "-50deg" } }}>
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </motion.g>
          <motion.line animate={controls} initial="normal" transition={{ duration: 0.6, ease: [0.4, 0, 0.2, 1] }} variants={{ normal: { rotate: 0, originX: "0%", originY: "100%" }, animate: { rotate: -360, originX: "0%", originY: "100%" } }} x1="12" x2="12" y1="12" y2="7" />
          <motion.line animate={controls} initial="normal" transition={{ duration: 0.5, ease: "easeInOut" }} variants={{ normal: { rotate: 0, originX: "0%", originY: "0%" }, animate: { rotate: -45, originX: "0%", originY: "0%" } }} x1="12" x2="16" y1="12" y2="14" />
        </svg>
      </span>
    );
  },
);
HistoryIcon.displayName = "HistoryIcon";

const HomeIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  ({ onMouseEnter, onMouseLeave, className, size, active, style, strokeWidth, ...props }, ref) => {
    const controls = useAnimation();
    const isControlledRef = useRef(false);
    useImperativeHandle(ref, () => {
      isControlledRef.current = true;
      return {
        startAnimation: () => controls.start("animate"),
        stopAnimation: () => controls.start("normal"),
      };
    });
    const start = useCallback(() => { void controls.start("animate"); }, [controls]);
    const stop = useCallback(() => { void controls.start("normal"); }, [controls]);
    const { wrap, hosted } = useAnimatedIconHost(active, start, stop);

    return (
      <span
        ref={wrap}
        className={cn("inline-grid size-6 shrink-0 place-items-center align-middle [&>svg]:size-full", className)}
        style={size ? { width: size, height: size, ...style } : style}
        onMouseEnter={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseEnter?.(e); else start(); }}
        onMouseLeave={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseLeave?.(e); else stop(); }}
        {...props}
      >
        <svg fill="none" height={size} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth ?? 2} viewBox="0 0 24 24" width={size}>
          <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <motion.path
            animate={controls}
            d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"
            transition={{ duration: 0.6, opacity: { duration: 0.2 } }}
            variants={{ normal: { pathLength: 1, opacity: 1 }, animate: { opacity: [0, 1], pathLength: [0, 1] } }}
          />
        </svg>
      </span>
    );
  },
);
HomeIcon.displayName = "HomeIcon";

const PlusIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  ({ onMouseEnter, onMouseLeave, className, size, active, style, strokeWidth, ...props }, ref) => {
    const controls = useAnimation();
    const isControlledRef = useRef(false);
    useImperativeHandle(ref, () => {
      isControlledRef.current = true;
      return {
        startAnimation: () => controls.start("animate"),
        stopAnimation: () => controls.start("normal"),
      };
    });
    const start = useCallback(() => { void controls.start("animate"); }, [controls]);
    const stop = useCallback(() => { void controls.start("normal"); }, [controls]);
    const { wrap, hosted } = useAnimatedIconHost(active, start, stop);

    return (
      <span
        ref={wrap}
        className={cn("inline-grid size-6 shrink-0 place-items-center align-middle [&>svg]:size-full", className)}
        style={size ? { width: size, height: size, ...style } : style}
        onMouseEnter={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseEnter?.(e); else start(); }}
        onMouseLeave={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseLeave?.(e); else stop(); }}
        {...props}
      >
        <motion.svg
          animate={controls}
          fill="none"
          height={size}
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth ?? 2}
          transition={{ type: "spring", stiffness: 100, damping: 15 }}
          variants={{ normal: { rotate: 0 }, animate: { rotate: 180 } }}
          viewBox="0 0 24 24"
          width={size}
        >
          <path d="M5 12h14" />
          <path d="M12 5v14" />
        </motion.svg>
      </span>
    );
  },
);
PlusIcon.displayName = "PlusIcon";

const SearchIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  ({ onMouseEnter, onMouseLeave, className, size, active, style, strokeWidth, ...props }, ref) => {
    const controls = useAnimation();
    const isControlledRef = useRef(false);
    useImperativeHandle(ref, () => {
      isControlledRef.current = true;
      return {
        startAnimation: () => controls.start("animate"),
        stopAnimation: () => controls.start("normal"),
      };
    });
    const start = useCallback(() => { void controls.start("animate"); }, [controls]);
    const stop = useCallback(() => { void controls.start("normal"); }, [controls]);
    const { wrap, hosted } = useAnimatedIconHost(active, start, stop);

    return (
      <span
        ref={wrap}
        className={cn("inline-grid size-6 shrink-0 place-items-center align-middle [&>svg]:size-full", className)}
        style={size ? { width: size, height: size, ...style } : style}
        onMouseEnter={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseEnter?.(e); else start(); }}
        onMouseLeave={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseLeave?.(e); else stop(); }}
        {...props}
      >
        <motion.svg
          animate={controls}
          fill="none"
          height={size}
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth ?? 2}
          transition={{ duration: 1, bounce: 0.3 }}
          variants={{ normal: { x: 0, y: 0 }, animate: { x: [0, 0, -3, 0], y: [0, -4, 0, 0] } }}
          viewBox="0 0 24 24"
          width={size}
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </motion.svg>
      </span>
    );
  },
);
SearchIcon.displayName = "SearchIcon";

const UserIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  ({ onMouseEnter, onMouseLeave, className, size, active, style, strokeWidth, ...props }, ref) => {
    const controls = useAnimation();
    const isControlledRef = useRef(false);
    useImperativeHandle(ref, () => {
      isControlledRef.current = true;
      return {
        startAnimation: () => controls.start("animate"),
        stopAnimation: () => controls.start("normal"),
      };
    });
    const start = useCallback(() => { void controls.start("animate"); }, [controls]);
    const stop = useCallback(() => { void controls.start("normal"); }, [controls]);
    const { wrap, hosted } = useAnimatedIconHost(active, start, stop);

    const pathVariant: Variants = {
      normal: { pathLength: 1, opacity: 1, pathOffset: 0 },
      animate: { pathLength: [0, 1], opacity: [0, 1], pathOffset: [1, 0] },
    };
    const circleVariant: Variants = {
      normal: { pathLength: 1, pathOffset: 0, scale: 1 },
      animate: { pathLength: [0, 1], pathOffset: [1, 0], scale: [0.5, 1] },
    };

    return (
      <span
        ref={wrap}
        className={cn("inline-grid size-6 shrink-0 place-items-center align-middle [&>svg]:size-full", className)}
        style={size ? { width: size, height: size, ...style } : style}
        onMouseEnter={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseEnter?.(e); else start(); }}
        onMouseLeave={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseLeave?.(e); else stop(); }}
        {...props}
      >
        <svg fill="none" height={size} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth ?? 2} viewBox="0 0 24 24" width={size}>
          <motion.circle animate={controls} cx="12" cy="8" r="5" variants={circleVariant} />
          <motion.path animate={controls} d="M20 21a8 8 0 0 0-16 0" transition={{ delay: 0.2, duration: 0.4 }} variants={pathVariant} />
        </svg>
      </span>
    );
  },
);
UserIcon.displayName = "UserIcon";

const BellIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  ({ onMouseEnter, onMouseLeave, className, size, active, style, strokeWidth, ...props }, ref) => {
    const controls = useAnimation();
    const isControlledRef = useRef(false);
    useImperativeHandle(ref, () => {
      isControlledRef.current = true;
      return {
        startAnimation: () => controls.start("animate"),
        stopAnimation: () => controls.start("normal"),
      };
    });
    const start = useCallback(() => { void controls.start("animate"); }, [controls]);
    const stop = useCallback(() => { void controls.start("normal"); }, [controls]);
    const { wrap, hosted } = useAnimatedIconHost(active, start, stop);

    return (
      <span
        ref={wrap}
        className={cn("inline-grid size-6 shrink-0 place-items-center align-middle [&>svg]:size-full", className)}
        style={size ? { width: size, height: size, ...style } : style}
        onMouseEnter={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseEnter?.(e); else start(); }}
        onMouseLeave={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseLeave?.(e); else stop(); }}
        {...props}
      >
        <motion.svg
          animate={controls}
          fill="none"
          height={size}
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth ?? 2}
          transition={{ duration: 0.5, ease: "easeInOut" }}
          variants={{ normal: { rotate: 0 }, animate: { rotate: [0, -10, 10, -10, 0] } }}
          viewBox="0 0 24 24"
          width={size}
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </motion.svg>
      </span>
    );
  },
);
BellIcon.displayName = "BellIcon";

const MessageCircleIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  ({ onMouseEnter, onMouseLeave, className, size, active, style, strokeWidth, ...props }, ref) => {
    const controls = useAnimation();
    const isControlledRef = useRef(false);
    useImperativeHandle(ref, () => {
      isControlledRef.current = true;
      return {
        startAnimation: () => controls.start("animate"),
        stopAnimation: () => controls.start("normal"),
      };
    });
    const start = useCallback(() => { void controls.start("animate"); }, [controls]);
    const stop = useCallback(() => { void controls.start("normal"); }, [controls]);
    const { wrap, hosted } = useAnimatedIconHost(active, start, stop);

    return (
      <span
        ref={wrap}
        className={cn("inline-grid size-6 shrink-0 place-items-center align-middle [&>svg]:size-full", className)}
        style={size ? { width: size, height: size, ...style } : style}
        onMouseEnter={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseEnter?.(e); else start(); }}
        onMouseLeave={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseLeave?.(e); else stop(); }}
        {...props}
      >
        <motion.svg
          animate={controls}
          fill="none"
          height={size}
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth ?? 2}
          variants={{
            normal: { scale: 1, rotate: 0 },
            animate: {
              scale: 1.05,
              rotate: [0, -7, 7, 0],
              transition: {
                rotate: { duration: 0.5, ease: "easeInOut" },
                scale: { type: "spring", stiffness: 400, damping: 10 },
              },
            },
          }}
          viewBox="0 0 24 24"
          width={size}
        >
          <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
        </motion.svg>
      </span>
    );
  },
);
MessageCircleIcon.displayName = "MessageCircleIcon";

const CompassIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  ({ onMouseEnter, onMouseLeave, className, size, active, style, strokeWidth, ...props }, ref) => {
    const controls = useAnimation();
    const isControlledRef = useRef(false);
    useImperativeHandle(ref, () => {
      isControlledRef.current = true;
      return {
        startAnimation: () => controls.start("animate"),
        stopAnimation: () => controls.start("normal"),
      };
    });
    const start = useCallback(() => { void controls.start("animate"); }, [controls]);
    const stop = useCallback(() => { void controls.start("normal"); }, [controls]);
    const { wrap, hosted } = useAnimatedIconHost(active, start, stop);

    return (
      <span
        ref={wrap}
        className={cn("inline-grid size-6 shrink-0 place-items-center align-middle [&>svg]:size-full", className)}
        style={size ? { width: size, height: size, ...style } : style}
        onMouseEnter={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseEnter?.(e); else start(); }}
        onMouseLeave={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseLeave?.(e); else stop(); }}
        {...props}
      >
        <svg fill="none" height={size} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth ?? 2} viewBox="0 0 24 24" width={size}>
          <circle cx="12" cy="12" r="10" />
          <motion.polygon
            animate={controls}
            points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"
            transition={{ type: "spring", stiffness: 120, damping: 15 }}
            variants={{ normal: { rotate: 0 }, animate: { rotate: 360 } }}
          />
        </svg>
      </span>
    );
  },
);
CompassIcon.displayName = "CompassIcon";

const SettingsIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  ({ onMouseEnter, onMouseLeave, className, size, active, style, strokeWidth, ...props }, ref) => {
    const controls = useAnimation();
    const isControlledRef = useRef(false);
    useImperativeHandle(ref, () => {
      isControlledRef.current = true;
      return {
        startAnimation: () => controls.start("animate"),
        stopAnimation: () => controls.start("normal"),
      };
    });
    const start = useCallback(() => { void controls.start("animate"); }, [controls]);
    const stop = useCallback(() => { void controls.start("normal"); }, [controls]);
    const { wrap, hosted } = useAnimatedIconHost(active, start, stop);

    return (
      <span
        ref={wrap}
        className={cn("inline-grid size-6 shrink-0 place-items-center align-middle [&>svg]:size-full", className)}
        style={size ? { width: size, height: size, ...style } : style}
        onMouseEnter={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseEnter?.(e); else start(); }}
        onMouseLeave={hosted ? undefined : (e) => { if (isControlledRef.current) onMouseLeave?.(e); else stop(); }}
        {...props}
      >
        <motion.svg
          animate={controls}
          fill="none"
          height={size}
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth ?? 2}
          transition={{ type: "spring", stiffness: 50, damping: 10 }}
          variants={{ normal: { rotate: 0 }, animate: { rotate: 180 } }}
          viewBox="0 0 24 24"
          width={size}
        >
          <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
          <circle cx="12" cy="12" r="3" />
        </motion.svg>
      </span>
    );
  },
);
SettingsIcon.displayName = "SettingsIcon";

export type TabIcon = IconLibraryKey;

export interface TabItem {
  id: string;
  label: string;
  icon: TabIcon;
  /** Shown only when > 0. */
  badge?: number;
  /** Optional custom icon node (e.g. signed-in user avatar). */
  customIcon?: React.ReactNode;
}

export type TabBarVariant = BottomBarVariant;

export interface TabBarProps {
  tabs?: TabItem[];
  variant?: TabBarVariant;
  size?: BottomBarSize;
  colorMode?: BottomBarColorMode;
  glassy?: boolean;
  /** Background opacity percentage (0–100). Lower = more transparent glass. */
  bgOpacity?: number;
  /** When true (e.g. scrolling down), hides the bar smoothly with Motion Brew's blur-glide animation. */
  hidden?: boolean;
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  actionLabel?: string;
  actionIcon?: IconLibraryKey;
  onAction?: () => void;
  ariaLabel?: string;
  className?: string;
}

const ANIMATED_ICONS: Partial<
  Record<
    TabIcon,
    React.ComponentType<{
      active?: boolean;
      className?: string;
      strokeWidth?: number;
    }>
  >
> = {
  home: HomeIcon,
  search: SearchIcon,
  analytics: ChartPieIcon,
  history: HistoryIcon,
  profile: UserIcon,
  bell: BellIcon,
  chat: MessageCircleIcon,
  explore: CompassIcon,
  settings: SettingsIcon,
};

const DEFAULT_TABS: TabItem[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "search", label: "Search", icon: "search" },
  { id: "analytics", label: "Analytics", icon: "analytics" },
  { id: "history", label: "History", icon: "history" },
  { id: "profile", label: "Profile", icon: "profile" },
];

const GLIDE = [0.22, 1, 0.36, 1] as const;
const SPRING: Transition = { type: "spring", stiffness: 500, damping: 34 };
const POP: Transition = { type: "spring", stiffness: 600, damping: 26 };

const SIZE_CLASSES: Record<
  BottomBarSize,
  {
    bar: string;
    pillH: string;
    pillW: string;
    pillPad: string;
    labelsH: string;
    iconOnlyH: string;
    iconSize: string;
    pillText: string;
    labelText: string;
    discSize: string;
    actionBtn: string;
  }
> = {
  compact: {
    bar: "p-1.5",
    pillH: "h-10",
    pillW: "w-10",
    pillPad: "gap-1.5 pl-3 pr-3.5",
    labelsH: "h-12",
    iconOnlyH: "h-10",
    iconSize: "size-[19px]",
    pillText: "text-[12px]",
    labelText: "text-[10px] leading-3.5",
    discSize: "size-8",
    actionBtn: "size-12 -mt-8",
  },
  normal: {
    bar: "p-2",
    pillH: "h-12",
    pillW: "w-12",
    pillPad: "gap-2 pl-4 pr-5",
    labelsH: "h-14",
    iconOnlyH: "h-12",
    iconSize: "size-[22px]",
    pillText: "text-[14px]",
    labelText: "text-[12px] leading-4",
    discSize: "size-10",
    actionBtn: "size-14 -mt-10",
  },
  large: {
    bar: "p-2.5",
    pillH: "h-13",
    pillW: "w-13",
    pillPad: "gap-2.5 pl-4 pr-5",
    labelsH: "h-15",
    iconOnlyH: "h-13",
    iconSize: "size-[24px]",
    pillText: "text-[15px]",
    labelText: "text-[12px] leading-4",
    discSize: "size-11",
    actionBtn: "size-15 -mt-11",
  },
};

export const TabBar = React.forwardRef<HTMLElement, TabBarProps>(function TabBar(
  {
    tabs = DEFAULT_TABS,
    variant = "pill",
    size = "normal",
    colorMode = "auto",
    glassy = false,
    bgOpacity = 88,
    hidden = false,
    value,
    defaultValue,
    onChange,
    actionLabel = "Create",
    actionIcon = "plus",
    onAction,
    ariaLabel = "Main navigation",
    className,
  },
  ref,
) {
  const still = !!useReducedMotion();
  const uid = React.useId();
  const root = React.useRef<HTMLElement>(null);
  React.useImperativeHandle(ref, () => root.current!);
  const seen = useInView(root, { once: true, amount: 0.2 });
  const shown = seen || still;

  const list = variant === "action" ? tabs.slice(0, 4) : tabs.slice(0, 5);
  const [own, setOwn] = React.useState(defaultValue ?? list[0]?.id ?? "");
  const current = value ?? own;

  const [playing, setPlaying] = React.useState<string | null>(null);
  const [taps, setTaps] = React.useState<Record<string, number>>({});
  const [spins, setSpins] = React.useState(0);
  const timer = React.useRef(0);

  React.useEffect(() => () => window.clearTimeout(timer.current), []);

  const choose = (id: string) => {
    setTaps((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
    setPlaying(id);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setPlaying(null), 900);
    if (value === undefined) setOwn(id);
    onChange?.(id);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const buttons = Array.from(
      root.current?.querySelectorAll<HTMLElement>("[data-tab]") ?? [],
    );
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    e.preventDefault();
    const next =
      buttons[
        (at + (e.key === "ArrowRight" ? 1 : buttons.length - 1)) % buttons.length
      ];
    next?.focus();
  };

  const sz = SIZE_CLASSES[size];

  const isForcedDark = colorMode === "dark";
  const isForcedLight = colorMode === "light";

  const clampedOpacity = Math.min(100, Math.max(0, Math.round(bgOpacity)));
  const alpha = clampedOpacity / 100;
  const surfaceBgStyle: React.CSSProperties = {
    backgroundColor: isForcedDark
      ? `rgba(24, 24, 27, ${alpha})`
      : isForcedLight
        ? `rgba(255, 255, 255, ${alpha})`
        : `rgb(var(--glass-surface-rgb) / ${clampedOpacity}%)`,
  };

  const surfaceClass = isForcedDark
    ? cn(
        "text-white border border-white/12 shadow-[0_2px_8px_rgba(0,0,0,0.35),0_14px_34px_-12px_rgba(0,0,0,0.65)]",
        (glassy || clampedOpacity < 100) && "backdrop-blur-xl",
      )
    : isForcedLight
      ? cn(
          "text-[#242423] border border-black/[0.06] shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-16px_rgba(0,0,0,0.18)]",
          (glassy || clampedOpacity < 100) && "backdrop-blur-xl",
        )
      : cn(
          "text-foreground border border-border/60 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-16px_rgba(0,0,0,0.18)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.35),0_14px_34px_-12px_rgba(0,0,0,0.65)]",
          (glassy || clampedOpacity < 100) && "backdrop-blur-xl",
        );

  const activePillBg = isForcedDark
    ? "bg-white/[0.12]"
    : isForcedLight
      ? "bg-[#242423]/[0.07]"
      : "bg-[#242423]/[0.07] dark:bg-white/[0.12]";

  const hoverWashBg = isForcedDark
    ? "bg-white/[0.08]"
    : isForcedLight
      ? "bg-[#242423]/[0.05]"
      : "bg-[#242423]/[0.05] dark:bg-white/[0.08]";

  const rippleBg = isForcedDark
    ? "bg-white/20"
    : isForcedLight
      ? "bg-[#242423]/15"
      : "bg-[#242423]/15 dark:bg-white/20";

  const activeInk = isForcedDark
    ? "text-white"
    : isForcedLight
      ? "text-[#242423]"
      : "text-[#242423] dark:text-white";

  const inactiveInk = isForcedDark
    ? "text-white/50 group-hover:text-white/80"
    : isForcedLight
      ? "text-[#a3a3a0] group-hover:text-[#5c5c59]"
      : "text-[#a3a3a0] group-hover:text-[#5c5c59] dark:text-white/50 dark:group-hover:text-white/80";

  const inactiveLabelInk = isForcedDark
    ? "text-white/50"
    : isForcedLight
      ? "text-[#242423]/45"
      : "text-[#242423]/45 dark:text-white/50";

  const dotBg = isForcedDark
    ? "bg-white"
    : isForcedLight
      ? "bg-[#242423]"
      : "bg-[#242423] dark:bg-white";

  const badgeRing = isForcedDark
    ? "ring-[#18181b]"
    : isForcedLight
      ? "ring-white"
      : "ring-white dark:ring-[#18181b]";

  const actionBtnTone = isForcedDark
    ? "bg-white text-[#18181b] ring-[#18181b] hover:bg-neutral-200"
    : isForcedLight
      ? "bg-[#242423] text-white ring-white hover:bg-[#3a3a38]"
      : "bg-[#242423] text-white ring-white hover:bg-[#3a3a38] dark:bg-white dark:text-[#18181b] dark:ring-[#18181b] dark:hover:bg-neutral-200";

  const tab = (t: TabItem, i: number) => {
    const on = t.id === current;
    const AnimatedIcon = ANIMATED_ICONS[t.icon];
    const ripple = taps[t.id] ?? 0;
    const pill = variant === "pill";
    const iconOnly = variant === "action";
    const badgeCount = typeof t.badge === "number" && t.badge > 0 ? t.badge : 0;

    return (
      <motion.button
        key={t.id}
        type="button"
        data-tab=""
        layout={pill && !still ? "position" : false}
        aria-label={badgeCount > 0 ? `${t.label}, ${badgeCount} new` : t.label}
        aria-current={on ? "page" : undefined}
        onClick={() => choose(t.id)}
        initial={still ? false : { opacity: 0, y: 12 }}
        animate={shown ? { opacity: 1, y: 0 } : undefined}
        whileTap={still ? undefined : { scale: 0.88 }}
        transition={{
          ...SPRING,
          opacity: { duration: 0.4, delay: still ? 0 : 0.12 + i * 0.04 },
          y: { ...SPRING, delay: still ? 0 : 0.12 + i * 0.04 },
        }}
        className={cn(
          "group relative flex cursor-pointer select-none items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
          pill
            ? `${sz.pillH} rounded-full`
            : iconOnly
              ? `${sz.iconOnlyH} flex-1 rounded-2xl`
              : `${sz.labelsH} flex-1 flex-col gap-1 rounded-2xl`,
          pill && (on ? sz.pillPad : sz.pillW),
        )}
      >
        {pill && on && (
          <motion.span
            layoutId={`${uid}-pill`}
            transition={still ? { duration: 0 } : SPRING}
            className={cn("absolute inset-0 rounded-full", activePillBg)}
          />
        )}

        {!on && (
          <span
            aria-hidden
            className={cn(
              "absolute rounded-full opacity-0 transition-opacity duration-200 group-hover:opacity-100",
              hoverWashBg,
              pill
                ? "inset-0"
                : iconOnly
                  ? `left-1/2 top-1/2 ${sz.discSize} -translate-x-1/2 -translate-y-1/2`
                  : `left-1/2 top-1 ${sz.discSize} -translate-x-1/2`,
            )}
          />
        )}

        <span className="relative grid place-items-center">
          {variant !== "pill" && on && (
            <motion.span
              layoutId={`${uid}-disc`}
              transition={still ? { duration: 0 } : SPRING}
              className={cn("absolute rounded-full", sz.discSize, activePillBg)}
            />
          )}

          <AnimatePresence>
            {!still && ripple > 0 && (
              <motion.span
                key={ripple}
                aria-hidden
                initial={{ scale: 0.4, opacity: 0.45 }}
                animate={{ scale: 2.2, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6, ease: GLIDE }}
                className={cn("absolute size-8 rounded-full", rippleBg)}
              />
            )}
          </AnimatePresence>

          <motion.span
            className={cn(
              "relative grid transition-colors duration-300",
              on ? activeInk : inactiveInk,
            )}
            animate={{ y: variant === "labels" && on && !still ? -1 : 0 }}
            transition={SPRING}
          >
            <motion.span
              key={ripple}
              className="grid"
              initial={
                ripple > 0 && !still ? { scale: 0.7, rotate: -14 } : false
              }
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 520, damping: 11 }}
            >
              {t.customIcon ? (
                t.customIcon
              ) : AnimatedIcon ? (
                <AnimatedIcon
                  className={sz.iconSize}
                  strokeWidth={on ? 2.25 : 2}
                  active={playing === t.id}
                />
              ) : (
                <IconLibraryGlyph
                  name={t.icon}
                  className={sz.iconSize}
                  strokeWidth={on ? 2.25 : 2}
                />
              )}
            </motion.span>
          </motion.span>

          <AnimatePresence>
            {badgeCount > 0 && (
              <motion.span
                key="badge"
                initial={still ? { opacity: 0 } : { scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={still ? { opacity: 0 } : { scale: 0, opacity: 0 }}
                transition={POP}
                className={cn(
                  "absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#d64545] px-1 text-[10px] font-semibold leading-none text-white ring-2",
                  badgeRing,
                )}
              >
                {badgeCount > 99 ? "99+" : badgeCount}
              </motion.span>
            )}
          </AnimatePresence>
        </span>

        {pill ? (
          <AnimatePresence initial={false} mode="popLayout">
            {on && (
              <motion.span
                key="label"
                initial={still ? { opacity: 0 } : { opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                transition={{
                  duration: 0.3,
                  ease: GLIDE,
                  delay: still ? 0 : 0.06,
                }}
                className={cn(
                  "relative whitespace-nowrap font-medium",
                  sz.pillText,
                  activeInk,
                )}
              >
                {t.label}
              </motion.span>
            )}
          </AnimatePresence>
        ) : iconOnly ? null : (
          <span
            className={cn(
              "relative max-w-full truncate transition-colors duration-300",
              sz.labelText,
              on ? cn("font-semibold", activeInk) : cn("font-medium", inactiveLabelInk),
            )}
          >
            {t.label}
          </span>
        )}

        {variant === "labels" && on && (
          <motion.span
            layoutId={`${uid}-dot`}
            transition={still ? { duration: 0 } : SPRING}
            className={cn("absolute -bottom-0.5 size-1 rounded-full", dotBg)}
          />
        )}
      </motion.button>
    );
  };

  const half = Math.ceil(list.length / 2);

  return (
    <motion.nav
      ref={root}
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      initial={still ? false : { opacity: 0, y: 24, filter: "blur(6px)" }}
      animate={
        hidden
          ? still
            ? { opacity: 0 }
            : { opacity: 0, y: 36, filter: "blur(6px)" }
          : shown
            ? {
                opacity: 1,
                y: 0,
                filter: "blur(0px)",
                transitionEnd: { filter: "none" },
              }
            : undefined
      }
      transition={{ duration: hidden ? 0.34 : 0.5, ease: GLIDE }}
      style={surfaceBgStyle}
      aria-hidden={hidden || undefined}
      className={cn(
        "relative isolate w-[380px] max-w-full rounded-full",
        variant !== "action" && "overflow-hidden",
        hidden && "pointer-events-none",
        sz.bar,
        surfaceClass,
        className,
      )}
    >
      <LayoutGroup id={uid}>
        {variant === "action" ? (
          <div className="relative flex items-center">
            {list.slice(0, half).map(tab)}
            <div className="relative grid w-16 shrink-0 place-items-center">
              <motion.button
                type="button"
                aria-label={actionLabel}
                onClick={() => {
                  setSpins((s) => s + 1);
                  onAction?.();
                }}
                initial={still ? false : { scale: 0.5, opacity: 0 }}
                animate={
                  shown
                    ? {
                        scale: 1,
                        opacity: 1,
                        rotate: still ? 0 : actionIcon === "plus" ? spins * 90 : 0,
                      }
                    : undefined
                }
                whileHover={still ? undefined : { y: -3 }}
                whileTap={still ? undefined : { scale: 0.88 }}
                transition={{
                  type: "spring",
                  stiffness: 420,
                  damping: 18,
                  opacity: { duration: 0.3, delay: still ? 0 : 0.25 },
                }}
                className={cn(
                  "relative grid cursor-pointer place-items-center rounded-full shadow-[0_10px_22px_-10px_rgba(36,36,35,0.6)] outline-none ring-4 transition-colors focus-visible:ring-primary/40",
                  sz.actionBtn,
                  actionBtnTone,
                )}
              >
                <AnimatePresence>
                  {!still && spins > 0 && (
                    <motion.span
                      key={spins}
                      aria-hidden
                      initial={{ scale: 1, opacity: 0.4 }}
                      animate={{ scale: 1.8, opacity: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.7, ease: GLIDE }}
                      className={cn("absolute inset-0 rounded-full", rippleBg)}
                    />
                  )}
                </AnimatePresence>
                {actionIcon === "plus" ? (
                  <PlusIcon className="relative size-6" strokeWidth={2.5} />
                ) : (
                  <IconLibraryGlyph
                    name={actionIcon}
                    className="relative size-5"
                    strokeWidth={2.25}
                  />
                )}
              </motion.button>
            </div>
            {list.slice(half).map((t, i) => tab(t, i + half))}
          </div>
        ) : (
          <div
            className={cn(
              "flex items-center",
              variant === "pill" ? "justify-between px-1" : "",
            )}
          >
            {list.map(tab)}
          </div>
        )}
      </LayoutGroup>
    </motion.nav>
  );
});
