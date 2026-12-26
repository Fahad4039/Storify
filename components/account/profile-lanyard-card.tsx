"use client";

import React, { useEffect, useState } from "react";
import { Camera, Star, Upload, Wallet } from "lucide-react";
import dynamic from "next/dynamic";

const Lanyard = dynamic(
  () => import("@/components/ui/lanyard").then((mod) => mod.Lanyard),
  { ssr: false },
);
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

async function buildFrontCardTexture(opts: {
  brandName: string;
  logoSrc: string;
  avatarSrc: string;
  userName: string;
  handle: string;
  loyaltyTier?: string;
  creditValue?: string;
  loyaltyPoints?: number;
  loyaltyEnabled?: boolean;
  isDark: boolean;
}): Promise<string> {
  const W = 1024;
  const H = 1440;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const [logoImg, avatarImg] = await Promise.all([
    loadImageSafe(opts.logoSrc),
    loadImageSafe(opts.avatarSrc),
  ]);

  // Base background matching theme
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  if (opts.isDark) {
    bgGrad.addColorStop(0, "#12131a");
    bgGrad.addColorStop(0.55, "#0d0e14");
    bgGrad.addColorStop(1, "#161824");
  } else {
    bgGrad.addColorStop(0, "#ffffff");
    bgGrad.addColorStop(0.55, "#f7f8fb");
    bgGrad.addColorStop(1, "#eef1f7");
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle top ambient sheen
  const glow = ctx.createRadialGradient(W * 0.5, 220, 40, W * 0.5, 220, 560);
  glow.addColorStop(
    0,
    opts.isDark ? "rgba(120, 145, 255, 0.16)" : "rgba(59, 130, 246, 0.10)",
  );
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Subtle inner hairline frame
  drawRoundedRect(ctx, 36, 36, W - 72, H - 72, 54);
  ctx.strokeStyle = opts.isDark
    ? "rgba(255, 255, 255, 0.10)"
    : "rgba(15, 23, 42, 0.09)";
  ctx.lineWidth = 3;
  ctx.stroke();

  const inkPrimary = opts.isDark ? "#f8fafc" : "#0f172a";
  const inkMuted = opts.isDark ? "#94a3b8" : "#64748b";
  const surfaceSoft = opts.isDark
    ? "rgba(255, 255, 255, 0.06)"
    : "rgba(15, 23, 42, 0.045)";
  const borderSoft = opts.isDark
    ? "rgba(255, 255, 255, 0.12)"
    : "rgba(15, 23, 42, 0.10)";

  // 1. Brand header (below lanyard punch slot)
  const headerY = 235;
  ctx.save();
  if (logoImg) {
    const maxLogoH = 68;
    const maxLogoW = 240;
    const scale = Math.min(maxLogoW / logoImg.naturalWidth, maxLogoH / logoImg.naturalHeight);
    const drawW = logoImg.naturalWidth * scale;
    const drawH = logoImg.naturalHeight * scale;
    ctx.drawImage(logoImg, (W - drawW) / 2, headerY - drawH / 2, drawW, drawH);
  } else {
    ctx.font = "700 44px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = inkPrimary;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fitText(ctx, opts.brandName, W - 160), W / 2, headerY);
  }
  ctx.restore();

  // Brand name caption under logo (if logo rendered)
  if (logoImg) {
    ctx.font = "600 24px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = inkMuted;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fitText(ctx, opts.brandName.toUpperCase(), W - 200), W / 2, headerY + 62);
  }

  // 2. Profile Photo Circle (or clean default profile icon + "Upload Photo")
  const avatarCX = W / 2;
  const avatarCY = 580;
  const avatarR = 178;

  // Outer ring
  ctx.beginPath();
  ctx.arc(avatarCX, avatarCY, avatarR + 12, 0, Math.PI * 2);
  ctx.fillStyle = opts.isDark ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.05)";
  ctx.fill();
  ctx.strokeStyle = borderSoft;
  ctx.lineWidth = 4;
  ctx.stroke();

  if (avatarImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarCX, avatarCY, avatarR, 0, Math.PI * 2);
    ctx.clip();
    const coverScale = Math.max(
      (avatarR * 2) / avatarImg.naturalWidth,
      (avatarR * 2) / avatarImg.naturalHeight,
    );
    const dw = avatarImg.naturalWidth * coverScale;
    const dh = avatarImg.naturalHeight * coverScale;
    ctx.drawImage(avatarImg, avatarCX - dw / 2, avatarCY - dh / 2, dw, dh);
    ctx.restore();
  } else {
    // Default user icon silhouette + Upload Photo prompt
    ctx.beginPath();
    ctx.arc(avatarCX, avatarCY, avatarR, 0, Math.PI * 2);
    ctx.fillStyle = opts.isDark ? "#1e2230" : "#e2e8f0";
    ctx.fill();

    // Dashed inner border hinting upload
    ctx.save();
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(avatarCX, avatarCY, avatarR - 14, 0, Math.PI * 2);
    ctx.strokeStyle = opts.isDark ? "rgba(148,163,184,0.45)" : "rgba(71,85,105,0.4)";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();

    // Person head
    ctx.beginPath();
    ctx.arc(avatarCX, avatarCY - 52, 52, 0, Math.PI * 2);
    ctx.fillStyle = opts.isDark ? "#64748b" : "#94a3b8";
    ctx.fill();

    // Person shoulders
    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarCX, avatarCY, avatarR - 20, 0, Math.PI * 2);
    ctx.clip();
    ctx.beginPath();
    ctx.arc(avatarCX, avatarCY + 132, 118, Math.PI * 1.15, Math.PI * 1.85);
    ctx.fillStyle = opts.isDark ? "#64748b" : "#94a3b8";
    ctx.fill();
    ctx.restore();

    // "Upload Photo" pill inside bottom of avatar circle
    drawRoundedRect(ctx, avatarCX - 118, avatarCY + 64, 236, 52, 26);
    ctx.fillStyle = opts.isDark ? "#f8fafc" : "#0f172a";
    ctx.fill();
    ctx.font = "700 24px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = opts.isDark ? "#0f172a" : "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Upload Photo", avatarCX, avatarCY + 91);
  }

  // 3. User Name & Handle
  ctx.font = "700 54px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = inkPrimary;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(fitText(ctx, opts.userName, W - 140), W / 2, 855);

  ctx.font = "500 32px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = inkMuted;
  ctx.fillText(fitText(ctx, opts.handle, W - 160), W / 2, 916);

  // Loyalty tier pill (if present)
  if (opts.loyaltyTier) {
    const tierText = `${opts.loyaltyTier.toUpperCase()} MEMBER`;
    ctx.font = "700 24px system-ui, -apple-system, sans-serif";
    const tw = Math.min(ctx.measureText(tierText).width + 64, W - 200);
    drawRoundedRect(ctx, (W - tw) / 2, 964, tw, 52, 26);
    ctx.fillStyle = opts.isDark ? "rgba(250, 204, 21, 0.14)" : "rgba(245, 158, 11, 0.14)";
    ctx.fill();
    ctx.strokeStyle = opts.isDark ? "rgba(250, 204, 21, 0.35)" : "rgba(217, 119, 6, 0.30)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = opts.isDark ? "#fde047" : "#b45309";
    ctx.fillText(tierText, W / 2, 991);
  }

  // 4. Bottom Details Box (Balance & Points)
  const boxY = 1085;
  const boxH = 220;
  const boxX = 88;
  const boxW = W - 176;
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 34);
  ctx.fillStyle = surfaceSoft;
  ctx.fill();
  ctx.strokeStyle = borderSoft;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const showPoints = Boolean(opts.loyaltyEnabled) && typeof opts.loyaltyPoints === "number";
  if (showPoints && opts.creditValue) {
    // Two columns: Balance | Points
    ctx.beginPath();
    ctx.moveTo(W / 2, boxY + 34);
    ctx.lineTo(W / 2, boxY + boxH - 34);
    ctx.strokeStyle = borderSoft;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = "600 24px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = inkMuted;
    ctx.fillText("BALANCE", boxX + boxW * 0.25, boxY + 74);
    ctx.fillText("POINTS", boxX + boxW * 0.75, boxY + 74);

    ctx.font = "700 44px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = inkPrimary;
    ctx.fillText(fitText(ctx, opts.creditValue, boxW * 0.44), boxX + boxW * 0.25, boxY + 144);
    ctx.fillText(
      fitText(ctx, `${opts.loyaltyPoints?.toLocaleString()} pts`, boxW * 0.44),
      boxX + boxW * 0.75,
      boxY + 144,
    );
  } else {
    ctx.textAlign = "center";
    ctx.font = "600 26px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = inkMuted;
    ctx.fillText("STORE BALANCE", W / 2, boxY + 74);

    ctx.font = "700 50px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = inkPrimary;
    ctx.fillText(fitText(ctx, opts.creditValue || "0", boxW - 60), W / 2, boxY + 146);
  }

  return canvas.toDataURL("image/png");
}

async function buildBackCardTexture(opts: {
  brandName: string;
  logoSrc: string;
  isDark: boolean;
}): Promise<string> {
  const W = 1024;
  const H = 1440;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const logoImg = await loadImageSafe(opts.logoSrc);

  // Clean minimalist surface — ONLY the website's logo, nothing else
  ctx.fillStyle = opts.isDark ? "#0d0e14" : "#ffffff";
  ctx.fillRect(0, 0, W, H);

  if (logoImg) {
    const maxW = 540;
    const maxH = 360;
    const scale = Math.min(maxW / logoImg.naturalWidth, maxH / logoImg.naturalHeight);
    const drawW = logoImg.naturalWidth * scale;
    const drawH = logoImg.naturalHeight * scale;
    ctx.drawImage(logoImg, (W - drawW) / 2, (H - drawH) / 2, drawW, drawH);
  } else {
    // Fallback monogram ONLY if logo asset failed to load
    ctx.font = "800 180px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = opts.isDark ? "#f8fafc" : "#0f172a";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(opts.brandName.charAt(0).toUpperCase(), W / 2, H / 2);
  }

  return canvas.toDataURL("image/png");
}

function buildStrapTexture(brandName: string, isDark: boolean): string {
  const W = 256;
  const H = 512;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = isDark ? "#111218" : "#18181b";
  ctx.fillRect(0, 0, W, H);

  // Subtle woven edge stitching
  ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
  ctx.fillRect(16, 0, 4, H);
  ctx.fillRect(W - 20, 0, 4, H);

  // Repeated website brand name along the strap
  const label = `${brandName.toUpperCase()}  •  `;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.font = "700 42px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 0, 0);
  ctx.restore();

  return canvas.toDataURL("image/png");
}

/**
 * User Overview 3D Lanyard Profile Card (Exact Official React Bits Three.js Lanyard — Storify v3.3.4)
 */
export function ProfileLanyardCard({
  locale,
  user,
  loyaltyTier,
  loyaltyPoints,
  creditValue,
}: ProfileLanyardCardProps) {
  const { storeName, logoUrl, darkModeLogoUrl, loyaltyEnabled } = useAppSettings();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const [avatarUrl, setAvatarUrl] = useState(user.image || "");
  const [frontTextureUrl, setFrontTextureUrl] = useState<string>("");
  const [backTextureUrl, setBackTextureUrl] = useState<string>("");
  const [strapTextureUrl, setStrapTextureUrl] = useState<string>("");

  const [avatarUpload, fileInputRef] = useAvatarUpload(
    locale,
    undefined,
    (newImage) => setAvatarUrl(newImage),
  );

  useEffect(() => {
    setAvatarUrl(user.image || "");
  }, [user.image]);

  const brandName = storeName?.trim() || "Storify";
  const resolvedLogo = isDark
    ? darkModeLogoUrl || logoUrl || "/logo-dark.png"
    : logoUrl || "/logo.png";

  const displayName = user.name?.trim() || user.email.split("@")[0] || "Member";
  const handle = `@${user.email.split("@")[0]}`;

  useEffect(() => {
    let cancelled = false;
    setStrapTextureUrl(buildStrapTexture(brandName, isDark));

    void Promise.all([
      buildFrontCardTexture({
        brandName,
        logoSrc: resolvedLogo,
        avatarSrc: avatarUrl,
        userName: displayName,
        handle,
        loyaltyTier,
        creditValue,
        loyaltyPoints,
        loyaltyEnabled,
        isDark,
      }),
      buildBackCardTexture({
        brandName,
        logoSrc: resolvedLogo,
        isDark,
      }),
    ]).then(([frontUrl, backUrl]) => {
      if (cancelled) return;
      if (frontUrl) setFrontTextureUrl(frontUrl);
      if (backUrl) setBackTextureUrl(backUrl);
    });

    return () => {
      cancelled = true;
    };
  }, [
    avatarUrl,
    brandName,
    creditValue,
    displayName,
    handle,
    isDark,
    loyaltyEnabled,
    loyaltyPoints,
    loyaltyTier,
    resolvedLogo,
  ]);

  return (
    <section className="relative overflow-hidden rounded-3xl border border-border/70 bg-card shadow-sm">
      {/* Exact Official React Bits Three.js 3D Lanyard Stage */}
      <div className="relative h-[430px] w-full sm:h-[470px]">
        <Lanyard
          frontImage={frontTextureUrl || undefined}
          backImage={backTextureUrl || undefined}
          strapImage={strapTextureUrl || undefined}
          cardColor={isDark ? "#12131a" : "#ffffff"}
          strapColor={isDark ? "#111218" : "#18181b"}
          orientation="portrait"
          finish="glossy"
          metal={isDark ? "silver" : "graphite"}
          cornerRadius={0.45}
          size={1.08}
          strapLength={1.25}
          interactive
          intro
          className="h-full w-full"
        />

        {/* Subtle interactive badge hint */}
        <span className="pointer-events-none absolute right-3.5 top-3.5 rounded-full border border-border/60 bg-background/80 px-2.5 py-1 text-[10px] font-medium text-muted-foreground backdrop-blur-sm">
          Drag or spin 3D badge
        </span>
      </div>

      {/* Bottom Action & Balance Strip (1-tap Photo Upload + Quick Balance) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 bg-muted/25 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          {creditValue ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background px-3 py-1 text-xs font-semibold text-foreground">
              <Wallet className="h-3.5 w-3.5 text-muted-foreground" />
              <span>{creditValue}</span>
            </span>
          ) : null}
          {loyaltyEnabled && typeof loyaltyPoints === "number" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background px-3 py-1 text-xs font-semibold text-foreground">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
              <span>{loyaltyPoints.toLocaleString()} pts</span>
            </span>
          ) : null}
          {loyaltyTier ? (
            <Badge
              variant="outline"
              className={cn(
                "h-6 rounded-full px-2.5 text-[10px] font-semibold uppercase tracking-wide",
                LOYALTY_CLASSES[loyaltyTier],
              )}
            >
              {loyaltyTier}
            </Badge>
          ) : null}
        </div>

        <Button
          type="button"
          size="sm"
          variant={avatarUrl ? "outline" : "default"}
          disabled={avatarUpload.isDisabled}
          onClick={avatarUpload.openPicker}
          className="h-8 gap-1.5 rounded-full px-3.5 text-xs font-semibold"
        >
          {avatarUrl ? (
            <>
              <Camera className="h-3.5 w-3.5" />
              <span>{avatarUpload.isUploading ? "Uploading..." : "Change Photo"}</span>
            </>
          ) : (
            <>
              <Upload className="h-3.5 w-3.5" />
              <span>{avatarUpload.isUploading ? "Uploading..." : "Upload Photo"}</span>
            </>
          )}
        </Button>
      </div>

      {/* Hidden file input & Storify Avatar Crop Dialog */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="sr-only"
        onChange={avatarUpload.handleFileChange}
      />
      {avatarUpload.cropFile ? (
        <AvatarCropDialog
          file={avatarUpload.cropFile}
          isUploading={avatarUpload.isUploading}
          onConfirm={avatarUpload.uploadCroppedFile}
          onCancel={avatarUpload.cancelCrop}
        />
      ) : null}
    </section>
  );
}

export default ProfileLanyardCard;
