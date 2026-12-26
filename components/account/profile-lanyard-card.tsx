"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Camera, RotateCw, Star, Upload, User } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { Badge } from "@/components/ui/badge";
import { useAppSettings } from "@/providers/app-settings-provider";
import { useTheme } from "@/providers/theme-provider";
import { LOYALTY_CLASSES } from "@/lib/theme-colors/status";
import { cn } from "@/lib/utils";
import type { LoyaltyTier } from "@/types";
import { useAvatarUpload } from "./use-avatar-upload";
import { AvatarCropDialog } from "./avatar-crop-dialog";

export interface ProfileLanyardCardProps {
  locale: string;
  user: {
    name: string;
    email: string;
    image?: string;
  };
  loyaltyTier?: LoyaltyTier;
  loyaltyPoints?: number;
  creditValue?: string;
}

interface PhysicsState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotZ: number;
  vRotZ: number;
  tiltX: number;
  tiltY: number;
}

/**
 * Interactive 3D Physics Lanyard Profile Card (React Bits Lanyard style — Storify v3.3.4)
 *
 * - Stretchy woven lanyard band printed with the website's own brand name
 * - Brushed metallic clamp, D-ring & eyelet with live damped spring/pendulum physics
 * - Drag, throw, swing & tap/click to flip 180deg
 * - Front: User profile photo (or default profile icon + working "Upload Photo" button),
 *   user name, handle & website branding
 * - Back: ONLY the website's logo — nothing else
 */
export function ProfileLanyardCard({
  locale,
  user,
  loyaltyTier,
  loyaltyPoints,
  creditValue,
}: ProfileLanyardCardProps) {
  const { storeName, logoUrl, darkModeLogoUrl, loyaltyEnabled } = useAppSettings();
  const { theme } = useTheme();
  const [avatarUrl, setAvatarUrl] = useState(user.image || "");
  const [isFlipped, setIsFlipped] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [avatarUpload, fileInputRef] = useAvatarUpload(
    locale,
    undefined,
    (newImage) => setAvatarUrl(newImage),
  );

  useEffect(() => {
    setAvatarUrl(user.image || "");
  }, [user.image]);

  const brandName = storeName?.trim() || "Storify";
  const resolvedLogo =
    theme === "dark"
      ? darkModeLogoUrl || logoUrl || "/logo-dark.png"
      : logoUrl || "/logo.png";

  const firstName =
    user.name?.trim().split(/\s+/)[0] || user.email.split("@")[0] || "Member";
  const handle = `@${user.email.split("@")[0]}`;

  // Physics refs (60fps rAF loop without React re-render overhead)
  const stageRef = useRef<HTMLDivElement>(null);
  const cardWrapRef = useRef<HTMLDivElement>(null);
  const strapPathLeftRef = useRef<SVGPathElement>(null);
  const strapPathRightRef = useRef<SVGPathElement>(null);
  const strapTextPathRef = useRef<SVGPathElement>(null);

  const physRef = useRef<PhysicsState>({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rotZ: 0,
    vRotZ: 0,
    tiltX: 0,
    tiltY: 0,
  });

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
    lastX: number;
    lastY: number;
    lastTime: number;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    moved: false,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
  });

  // Gentle initial drop swing on mount
  useEffect(() => {
    physRef.current.y = -28;
    physRef.current.x = 18;
    physRef.current.rotZ = -6;
    physRef.current.vx = -2.2;

    let rafId = 0;

    const step = () => {
      const p = physRef.current;
      const d = dragRef.current;

      if (!d.active) {
        // Spring return to rest (0, 0) with realistic weight & damping
        const stiffness = 0.085;
        const damping = 0.87;
        const ax = -p.x * stiffness;
        const ay = -p.y * stiffness;
        p.vx = (p.vx + ax) * damping;
        p.vy = (p.vy + ay) * damping;
        p.x += p.vx;
        p.y += p.vy;

        // Pendulum Z-rotation coupled to horizontal velocity & displacement
        const targetRotZ = Math.max(-24, Math.min(24, -p.x * 0.14 - p.vx * 1.15));
        const rotForce = (targetRotZ - p.rotZ) * 0.14;
        p.vRotZ = (p.vRotZ + rotForce) * 0.84;
        p.rotZ += p.vRotZ;

        // Smoothly relax 3D tilt back to neutral
        p.tiltX += (0 - p.tiltX) * 0.12;
        p.tiltY += (0 - p.tiltY) * 0.12;
      } else {
        // While dragging, gently tilt toward movement velocity
        const targetRotZ = Math.max(-22, Math.min(22, -p.vx * 1.1 - p.x * 0.08));
        p.rotZ += (targetRotZ - p.rotZ) * 0.25;
        const targetTiltY = Math.max(-22, Math.min(22, p.vx * 1.5));
        const targetTiltX = Math.max(-18, Math.min(18, -p.vy * 1.2));
        p.tiltX += (targetTiltX - p.tiltX) * 0.2;
        p.tiltY += (targetTiltY - p.tiltY) * 0.2;
      }

      // Apply 3D transform to card wrapper
      if (cardWrapRef.current) {
        cardWrapRef.current.style.transform = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0) rotateZ(${p.rotZ.toFixed(2)}deg) rotateX(${p.tiltX.toFixed(2)}deg) rotateY(${p.tiltY.toFixed(2)}deg)`;
      }

      // Update dynamic SVG woven lanyard strap curves from top anchor (160, 0) to clamp (160 + x, 92 + y)
      const endX = 160 + p.x;
      const endY = 92 + p.y;
      const midX = 160 + p.x * 0.48;
      const midY = Math.max(30, endY * 0.52);

      const leftD = `M 140 -6 Q ${midX - 11} ${midY} ${endX - 6} ${endY}`;
      const rightD = `M 180 -6 Q ${midX + 11} ${midY} ${endX + 6} ${endY}`;
      const centerD = `M 160 -4 Q ${midX} ${midY} ${endX} ${endY}`;

      strapPathLeftRef.current?.setAttribute("d", leftD);
      strapPathRightRef.current?.setAttribute("d", rightD);
      strapTextPathRef.current?.setAttribute("d", centerD);

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    // Allow interactive buttons (like Upload Photo) inside the card to click normally
    if ((e.target as HTMLElement)?.closest("button, a, input")) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = physRef.current;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: p.x,
      originY: p.y,
      moved: false,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: performance.now(),
    };
    setIsDragging(true);
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;

    const dxTotal = e.clientX - d.startX;
    const dyTotal = e.clientY - d.startY;
    if (Math.hypot(dxTotal, dyTotal) > 6) {
      d.moved = true;
    }

    const now = performance.now();
    const dt = Math.max(8, now - d.lastTime);
    const vx = ((e.clientX - d.lastX) / dt) * 16;
    const vy = ((e.clientY - d.lastY) / dt) * 16;

    // Soft elastic resistance so lanyard stretches naturally without leaving container
    const nextX = Math.max(-110, Math.min(110, d.originX + dxTotal * 0.72));
    const nextY = Math.max(-36, Math.min(92, d.originY + dyTotal * 0.65));

    physRef.current.x = nextX;
    physRef.current.y = nextY;
    physRef.current.vx = vx;
    physRef.current.vy = vy;

    d.lastX = e.clientX;
    d.lastY = e.clientY;
    d.lastTime = now;
  }, []);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    d.active = false;
    setIsDragging(false);

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }

    // Tap/click without dragging flips the 3D lanyard card!
    if (!d.moved) {
      setIsFlipped((prev) => !prev);
      physRef.current.vRotZ += 2.2;
    }
  }, []);

  return (
    <section
      aria-label={`${brandName} Member Lanyard`}
      className="relative overflow-hidden rounded-3xl border border-border/55 bg-linear-to-b from-muted/50 via-card/80 to-card/95 px-4 pb-6 pt-0 shadow-sm dark:border-white/10 dark:from-[#0c0d10] dark:via-[#111318] dark:to-[#151820]"
    >
      {/* Hidden avatar file input wired to real Storify avatar upload flow */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={avatarUpload.handleFileChange}
        className="hidden"
        aria-label="Upload profile photo"
      />

      {/* Subtle ambient glow behind the badge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-radial from-primary/15 via-transparent to-transparent blur-2xl"
      />

      {/* Top anchor bar */}
      <div className="relative mx-auto flex w-full max-w-[320px] flex-col items-center">
        {/* Top metallic pin slot */}
        <div
          aria-hidden="true"
          className="z-20 h-2.5 w-16 rounded-b-full border-x border-b border-border/60 bg-linear-to-b from-zinc-300 to-zinc-400 shadow-sm dark:from-zinc-700 dark:to-zinc-800"
        />

        {/* Interactive physics stage */}
        <div
          ref={stageRef}
          className="relative flex w-full flex-col items-center pt-[86px] [perspective:1200px]"
        >
          {/* Stretchy Woven Lanyard Strap SVG */}
          <svg
            aria-hidden="true"
            viewBox="0 0 320 185"
            className="pointer-events-none absolute left-1/2 top-0 z-10 h-[185px] w-[320px] -translate-x-1/2 overflow-visible"
          >
            <defs>
              <linearGradient id="storify-strap-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#18181b" />
                <stop offset="50%" stopColor="#27272a" />
                <stop offset="100%" stopColor="#18181b" />
              </linearGradient>
              <path id="storify-strap-text-curve" ref={strapTextPathRef} d="M 160 -4 Q 160 46 160 92" />
            </defs>
            {/* Left & Right woven ribbons forming a realistic lanyard band */}
            <path
              ref={strapPathLeftRef}
              d="M 140 -6 Q 149 46 154 92"
              fill="none"
              stroke="url(#storify-strap-grad)"
              strokeWidth="16"
              strokeLinecap="round"
            />
            <path
              ref={strapPathRightRef}
              d="M 180 -6 Q 171 46 166 92"
              fill="none"
              stroke="url(#storify-strap-grad)"
              strokeWidth="16"
              strokeLinecap="round"
            />
            {/* Website brand name subtly woven along the lanyard strap */}
            <text
              fill="rgba(255,255,255,0.48)"
              fontSize="7"
              fontWeight="700"
              letterSpacing="2.4"
              textAnchor="middle"
            >
              <textPath href="#storify-strap-text-curve" startOffset="50%">
                {brandName.toUpperCase()}
              </textPath>
            </text>
          </svg>

          {/* Draggable, Swinging, 3D-Flipping Badge Assembly */}
          <div
            ref={cardWrapRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            role="button"
            tabIndex={0}
            aria-label={`${brandName} profile badge. Drag to swing or press to flip.`}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setIsFlipped((prev) => !prev);
              }
            }}
            className={cn(
              "relative z-20 flex flex-col items-center select-none touch-none will-change-transform [transform-style:preserve-3d]",
              isDragging ? "cursor-grabbing" : "cursor-grab",
            )}
          >
            {/* Brushed Metal Clamp + Swivel Ring + Slot Clip */}
            <div className="relative z-30 -mb-2.5 flex flex-col items-center">
              <div className="h-3.5 w-7 rounded-t-md border border-zinc-400/70 bg-linear-to-b from-zinc-200 via-zinc-300 to-zinc-500 shadow-sm dark:border-zinc-500/60 dark:from-zinc-400 dark:via-zinc-500 dark:to-zinc-700" />
              <div className="-mt-0.5 h-3 w-3.5 rounded-full border-2 border-zinc-400 bg-transparent dark:border-zinc-500" />
              <div className="-mt-1 h-4 w-9 rounded-md border border-zinc-400/80 bg-linear-to-b from-zinc-100 via-zinc-300 to-zinc-500 shadow-md dark:border-zinc-500/70 dark:from-zinc-500 dark:via-zinc-600 dark:to-zinc-800" />
            </div>

            {/* 3D Flipping Card Body */}
            <div
              className={cn(
                "relative h-[338px] w-[248px] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] [transform-style:preserve-3d] sm:h-[354px] sm:w-[264px]",
                isFlipped && "[transform:rotateY(180deg)]",
              )}
            >
              {/* ── FRONT FACE: Website Logo + User Photo/Upload + Member Details ── */}
              <div className="absolute inset-0 flex flex-col items-center justify-between overflow-hidden rounded-[24px] border border-border/80 bg-linear-to-br from-white via-zinc-50 to-zinc-100 p-4 text-center shadow-[0_20px_50px_rgba(0,0,0,0.16)] [backface-visibility:hidden] dark:border-white/15 dark:from-[#181a20] dark:via-[#12141a] dark:to-[#0c0d11] dark:shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
                {/* Specular glass sheen */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-16 -top-16 h-44 w-44 rounded-full bg-white/35 blur-2xl dark:bg-white/6"
                />

                {/* Top slot hole + Website Logo & Brand Name */}
                <div className="relative z-10 flex w-full flex-col items-center">
                  <div className="mb-3 h-2 w-11 rounded-full border border-border/70 bg-background/80 shadow-inner dark:border-white/15 dark:bg-black/60" />
                  <div className="flex items-center justify-center gap-2">
                    <div className="relative h-6 w-6 overflow-hidden rounded-md">
                      <AppImage
                        src={resolvedLogo}
                        alt={brandName}
                        fill
                        sizes="24px"
                        className="object-contain"
                      />
                    </div>
                    <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-foreground">
                      {brandName}
                    </span>
                  </div>
                </div>

                {/* Center: Profile Photo OR Default Profile Icon + Upload Photo prompt */}
                <div className="relative z-10 my-2 flex flex-col items-center">
                  <div className="relative">
                    <div className="relative h-24 w-24 overflow-hidden rounded-full border-[3px] border-primary/25 bg-muted shadow-md dark:border-white/20">
                      {avatarUrl ? (
                        <AppImage
                          src={avatarUrl}
                          alt={user.name || firstName}
                          fill
                          sizes="96px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-linear-to-br from-primary/15 to-primary/5 text-primary">
                          <User className="h-11 w-11 stroke-[1.6]" />
                        </div>
                      )}
                    </div>

                    {/* Quick camera trigger when photo already exists */}
                    {avatarUrl ? (
                      <button
                        type="button"
                        onClick={avatarUpload.openPicker}
                        disabled={avatarUpload.isDisabled}
                        aria-label="Change profile photo"
                        className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-background bg-foreground text-background shadow-md transition-transform hover:scale-105 active:scale-95 disabled:opacity-50"
                      >
                        <Camera className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>

                  {/* When no photo is uploaded, show clear "Upload Photo" button */}
                  {!avatarUrl ? (
                    <button
                      type="button"
                      onClick={avatarUpload.openPicker}
                      disabled={avatarUpload.isDisabled}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground shadow-sm transition-all hover:opacity-90 active:scale-95 disabled:opacity-50"
                    >
                      <Upload className="h-3 w-3" />
                      {avatarUpload.isUploading ? "Uploading..." : "Upload Photo"}
                    </button>
                  ) : null}
                </div>

                {/* User Identity */}
                <div className="relative z-10 w-full space-y-0.5">
                  <h1 className="truncate text-base font-bold tracking-tight text-foreground sm:text-lg">
                    {user.name || firstName}
                  </h1>
                  <p className="truncate text-[11px] font-medium text-muted-foreground">
                    {handle}
                  </p>
                </div>

                {/* Compact Member Footer (Tier / Balance Pill) */}
                <div className="relative z-10 mt-2 flex w-full items-center justify-between gap-2 rounded-2xl border border-border/50 bg-background/70 px-3 py-2 text-[11px] dark:border-white/10 dark:bg-white/5">
                  {loyaltyEnabled && loyaltyTier ? (
                    <Badge
                      variant="outline"
                      className={cn("h-5 px-2 text-[10px]", LOYALTY_CLASSES[loyaltyTier])}
                    >
                      <Star className="mr-1 h-2.5 w-2.5" />
                      {loyaltyTier.charAt(0).toUpperCase() + loyaltyTier.slice(1)}
                    </Badge>
                  ) : (
                    <span className="font-semibold text-muted-foreground">Member Pass</span>
                  )}

                  {creditValue ? (
                    <span className="truncate font-bold tabular-nums text-foreground">
                      {creditValue}
                    </span>
                  ) : typeof loyaltyPoints === "number" && loyaltyEnabled ? (
                    <span className="truncate font-bold tabular-nums text-foreground">
                      {loyaltyPoints.toLocaleString(locale)} pts
                    </span>
                  ) : null}
                </div>
              </div>

              {/* ── BACK FACE: ONLY Website Logo, nothing else ── */}
              <div className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden rounded-[24px] border border-border/80 bg-linear-to-br from-zinc-900 via-zinc-950 to-black p-6 shadow-[0_24px_60px_rgba(0,0,0,0.45)] [backface-visibility:hidden] [transform:rotateY(180deg)] dark:border-white/15">
                {/* Top slot cutout matching front */}
                <div className="absolute top-4 h-2 w-11 rounded-full border border-white/15 bg-black/70 shadow-inner" />
                <div className="relative h-24 w-24 sm:h-28 sm:w-28">
                  <AppImage
                    src={darkModeLogoUrl || logoUrl || "/logo-dark.png"}
                    alt={brandName}
                    fill
                    sizes="112px"
                    className="object-contain"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Subtle interactive affordance */}
        <button
          type="button"
          onClick={() => setIsFlipped((prev) => !prev)}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-border/50 bg-background/60 px-3 py-1 text-[11px] font-medium text-muted-foreground backdrop-blur-sm transition-colors hover:text-foreground"
        >
          <RotateCw className="h-3 w-3" />
          Drag to swing · Tap to flip
        </button>
      </div>

      {/* Real Avatar Crop Modal when user uploads a photo from the Lanyard */}
      {avatarUpload.cropFile ? (
        <AvatarCropDialog
          file={avatarUpload.cropFile}
          isUploading={avatarUpload.isUploading}
          onCancel={avatarUpload.cancelCrop}
          onConfirm={avatarUpload.uploadCroppedFile}
        />
      ) : null}
    </section>
  );
}
