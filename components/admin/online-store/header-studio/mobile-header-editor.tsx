"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  ArrowDown,
  ArrowUp,
  MapPin,
  Moon,
  Plus,
  Search,
  Share2,
  Store,
  Sun,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { IconLibraryPicker } from "@/components/admin/online-store/icon-library-picker";
import {
  IconLibraryGlyph,
  type IconLibraryKey,
} from "@/lib/site-config/icon-library";
import type { HeaderSettings } from "@/lib/site-config/header-config";
import type { PreviewBrand } from "@/components/admin/online-store/header-studio/header-studio-preview";
import { cn } from "@/lib/utils";

type MobileAction = HeaderSettings["mobile"]["actions"][number];
type PreviewScreen = "home" | "subpage" | "product";

const ACTION_TYPES: Array<{
  value: MobileAction["type"];
  label: string;
  defaultIcon: IconLibraryKey;
}> = [
  { value: "cart", label: "Cart Drawer (with live count)", defaultIcon: "cart" },
  { value: "search", label: "Search Popup (in Header)", defaultIcon: "search" },
  { value: "theme", label: "Dark / Light Mode", defaultIcon: "sun" },
  { value: "menu", label: "Menu Drawer", defaultIcon: "menu" },
  { value: "notifications", label: "Notifications (Bell)", defaultIcon: "bell" },
  { value: "wishlist", label: "Wishlist", defaultIcon: "heart" },
  { value: "account", label: "Account", defaultIcon: "profile" },
  { value: "custom", label: "Custom Link", defaultIcon: "sparkles" },
];

const SIZE_LABELS: Record<HeaderSettings["mobile"]["size"], string> = {
  compact: "Compact (52px)",
  normal: "Normal (56px)",
  large: "Large (64px)",
};

interface MobileHeaderEditorProps {
  mobile: HeaderSettings["mobile"];
  brand: PreviewBrand;
  onChange: (patch: Partial<HeaderSettings["mobile"]>) => void;
}

export function MobileHeaderEditor({
  mobile,
  brand,
  onChange,
}: MobileHeaderEditorProps) {
  const [previewDark, setPreviewDark] = useState(false);
  const [previewScreen, setPreviewScreen] = useState<PreviewScreen>("home");
  const [previewOrbIndex, setPreviewOrbIndex] = useState(0);

  const logoSrc =
    previewDark && brand.darkLogoUrl ? brand.darkLogoUrl : brand.logoUrl;
  const storeName = brand.storeName || "Storify";
  const opacity = Math.min(100, Math.max(0, Math.round(mobile.bgOpacity ?? 88)));
  const alpha = opacity / 100;
  const size = mobile.size ?? "normal";
  const cycleIntervalMs = Math.min(
    30000,
    Math.max(2000, Math.round(mobile.cycleIntervalMs ?? 10000)),
  );

  const actions: MobileAction[] =
    mobile.actions && mobile.actions.length > 0
      ? mobile.actions
      : [
          { id: "cart", type: "cart", icon: "cart", label: "Cart", enabled: true },
          { id: "search", type: "search", icon: "search", label: "Search", enabled: true },
          { id: "theme", type: "theme", icon: "sun", label: "Theme", enabled: true },
          { id: "menu", type: "menu", icon: "menu", label: "Menu", enabled: true },
        ];
  const placeholders =
    mobile.searchPlaceholders && mobile.searchPlaceholders.length > 0
      ? mobile.searchPlaceholders
      : ["Search products..."];

  const enabledActions = actions.filter((a) => a.enabled);
  const previewOrbList =
    previewScreen === "product" && mobile.showShareButton
      ? [
          { id: "__share__", type: "share" as const, icon: "share", label: "Share", enabled: true },
          ...enabledActions,
        ]
      : enabledActions;

  useEffect(() => {
    if (previewOrbList.length <= 1) return;
    const id = window.setInterval(() => {
      setPreviewOrbIndex((prev) => (prev + 1) % previewOrbList.length);
    }, cycleIntervalMs);
    return () => window.clearInterval(id);
  }, [previewOrbList.length, cycleIntervalMs]);

  const activePreviewOrb =
    previewOrbList.length > 0
      ? previewOrbList[previewOrbIndex % previewOrbList.length]
      : null;

  const boxSurfaceStyle: CSSProperties = {
    backgroundColor: previewDark
      ? `rgba(24, 24, 27, ${alpha})`
      : `rgba(255, 255, 255, ${alpha})`,
  };
  const boxCircleSize =
    size === "compact" ? "h-[52px] w-[52px]" : size === "large" ? "h-16 w-16" : "h-14 w-14";
  const boxMiddleH =
    size === "compact"
      ? "h-[52px] px-3.5"
      : size === "large"
        ? "h-16 px-5"
        : "h-14 px-4";

  const updateAction = (index: number, patch: Partial<MobileAction>) => {
    const next = actions.map((item, i) => (i === index ? { ...item, ...patch } : item));
    onChange({ actions: next });
  };

  const moveAction = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= actions.length) return;
    const next = [...actions];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange({ actions: next });
  };

  const addAction = () => {
    if (actions.length >= 6) return;
    onChange({
      actions: [
        ...actions,
        {
          id: `action-${Date.now()}`,
          type: "custom",
          icon: "sparkles",
          label: "Deals",
          href: "/products",
          enabled: true,
        },
      ],
    });
  };

  const removeAction = (index: number) => {
    if (actions.length <= 1) return;
    onChange({ actions: actions.filter((_, i) => i !== index) });
  };

  return (
    <div className="space-y-4">
      {/* Live 3-Box Floating Glass Preview */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Live 3-Box Mobile Header Preview</CardTitle>
              <CardDescription>
                Box 1 (Logo/Home) · Box 2 (Brand or Breadcrumb) · Box 3 (One-by-one cycling icons)
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(["home", "subpage", "product"] as const).map((screen) => (
                <button
                  key={screen}
                  type="button"
                  onClick={() => setPreviewScreen(screen)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                    previewScreen === screen
                      ? "border-primary bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {screen === "home"
                    ? "Home"
                    : screen === "subpage"
                      ? "Sub-page"
                      : "Product"}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPreviewDark((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {previewDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                {previewDark ? "Light" : "Dark"}
              </button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div
            className={cn(
              "mx-auto w-full max-w-[390px] overflow-hidden rounded-2xl border p-3 pt-4 transition-colors",
              previewDark
                ? "border-neutral-800 bg-gradient-to-br from-neutral-900 via-indigo-950/60 to-neutral-950 text-white"
                : "border-neutral-200 bg-gradient-to-br from-sky-100 via-white to-amber-100 text-neutral-900",
            )}
          >
            {/* 3-Box Row */}
            <div className="flex w-full items-center gap-2">
              {/* Box 1: Circle Logo / Home */}
              {mobile.showLogo ? (
                <div
                  style={boxSurfaceStyle}
                  className={cn(
                    "inline-flex shrink-0 items-center justify-center rounded-full border shadow-md",
                    previewDark ? "border-white/15" : "border-black/10",
                    (mobile.glassy || opacity < 100) && "backdrop-blur-xl",
                    boxCircleSize,
                  )}
                >
                  {logoSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={logoSrc}
                      alt={storeName}
                      className="h-7 w-7 object-contain"
                    />
                  ) : (
                    <Store className="h-5 w-5 text-primary" />
                  )}
                </div>
              ) : null}

              {/* Box 2: Wide Rounded Pill */}
              <div
                style={boxSurfaceStyle}
                className={cn(
                  "flex min-w-0 flex-1 items-center rounded-full border shadow-md",
                  previewDark ? "border-white/15" : "border-black/10",
                  (mobile.glassy || opacity < 100) && "backdrop-blur-xl",
                  boxMiddleH,
                )}
              >
                {previewScreen !== "home" && mobile.showBreadcrumbInHeader ? (
                  <span className="inline-flex min-w-0 flex-1 items-center justify-center truncate text-[13px] font-bold tracking-tight">
                    {previewScreen === "product"
                      ? "Electronics  ↕  Apple"
                      : "Accessibility"}
                  </span>
                ) : (
                  <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
                    {mobile.showBrandName ? (
                      <span
                        className={cn(
                          "truncate text-[15px] font-extrabold tracking-tight",
                          mobile.animateBrandName && "storify-brand-gradient-text",
                        )}
                      >
                        {storeName}
                      </span>
                    ) : null}
                    {mobile.showSearch ? (
                      <span className="inline-flex min-w-0 items-center gap-1 truncate text-[11px] opacity-65">
                        <Search className="h-3 w-3 shrink-0" />
                        <span className="truncate">{placeholders[0]}</span>
                      </span>
                    ) : null}
                  </div>
                )}
              </div>

              {/* Box 3: Circle Cycling Action Orb (exact same size as Box 1) */}
              <div
                style={boxSurfaceStyle}
                className={cn(
                  "relative inline-flex shrink-0 items-center justify-center rounded-full border shadow-md",
                  previewDark ? "border-white/15" : "border-black/10",
                  (mobile.glassy || opacity < 100) && "backdrop-blur-xl",
                  boxCircleSize,
                )}
              >
                {activePreviewOrb ? (
                  activePreviewOrb.type === "share" ? (
                    <Share2 className="h-5 w-5" />
                  ) : activePreviewOrb.type === "theme" ? (
                    previewDark ? (
                      <Sun className="h-5 w-5" />
                    ) : (
                      <Moon className="h-5 w-5" />
                    )
                  ) : (
                    <IconLibraryGlyph name={activePreviewOrb.icon} className="h-5 w-5" />
                  )
                ) : null}

                {enabledActions.some((a) => a.type === "cart") ? (
                  <span className="absolute -right-0.5 -top-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#d64545] px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-[#18181b]">
                    3
                  </span>
                ) : null}


              </div>
            </div>

            {previewScreen !== "product" && mobile.showLocation ? (
              <div className="mt-1.5 flex items-center">
                <span
                  style={boxSurfaceStyle}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium",
                    previewDark ? "border-white/15" : "border-black/10",
                  )}
                >
                  <MapPin className="h-3 w-3" />
                  Your City
                </span>
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Size, Transparency & Look (Matches Bottom Bar 1:1) */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Size, Glass &amp; Behavior</CardTitle>
          <CardDescription>
            Exact same pixel heights &amp; frosted glass opacity formula as your Bottom Bar.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Header Size */}
          <div className="space-y-2">
            <Label className="text-xs font-medium">3-Box Header Height (Matches Bottom Bar)</Label>
            <div className="flex flex-wrap gap-1.5">
              {(["compact", "normal", "large"] as const).map((sz) => (
                <Button
                  key={sz}
                  type="button"
                  size="sm"
                  variant={size === sz ? "default" : "outline"}
                  onClick={() => onChange({ size: sz })}
                >
                  {SIZE_LABELS[sz]}
                </Button>
              ))}
            </div>
          </div>

          {/* Background Opacity / Transparency Slider */}
          <div className="space-y-2 rounded-xl border p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-medium">Background Opacity (Transparency)</div>
                <p className="text-xs text-muted-foreground">
                  Default 88% matches your Bottom Bar exactly. Lower = more transparent glass.
                </p>
              </div>
              <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums">
                {opacity}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={opacity}
              aria-label="Mobile header background opacity"
              onChange={(e) =>
                onChange({
                  bgOpacity: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                })
              }
              className="h-2 w-full cursor-pointer accent-primary"
            />
          </div>

          {/* Box 3 Icon Cycle Speed (default 10s; swipe up/down switches anytime, tap runs directly) */}
          <div className="space-y-2 rounded-xl border p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-medium">Box 3 Icon Auto-Switch Time</div>
                <p className="text-xs text-muted-foreground">
                  Default 10s per icon. Users can swipe up/down with their finger anytime, and tap presses the shown button directly.
                </p>
              </div>
              <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums">
                {Math.round(cycleIntervalMs / 1000)}s
              </span>
            </div>
            <input
              type="range"
              min={2000}
              max={30000}
              step={1000}
              value={cycleIntervalMs}
              aria-label="Box 3 icon cycle interval"
              onChange={(e) =>
                onChange({
                  cycleIntervalMs: Math.min(
                    30000,
                    Math.max(2000, Number(e.target.value) || 10000),
                  ),
                })
              }
              className="h-2 w-full cursor-pointer accent-primary"
            />
          </div>

          {/* Feature Toggles */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ToggleRow
              label="Frosted Glass Blur"
              hint="Soft see-through blur matching the Bottom Bar"
              checked={mobile.glassy}
              onCheckedChange={(glassy) => onChange({ glassy })}
            />
            <ToggleRow
              label="Hide on Scroll Down"
              hint="Glides out with the Bottom Bar on scroll down & returns on scroll up"
              checked={mobile.hideOnScroll}
              onCheckedChange={(hideOnScroll) => onChange({ hideOnScroll })}
            />
            <ToggleRow
              label="Show Box 1 (Logo / Home)"
              hint="Circular Home button with your website logo on the left"
              checked={mobile.showLogo}
              onCheckedChange={(showLogo) => onChange({ showLogo })}
            />
            <ToggleRow
              label="Show Store Name (Home)"
              hint="Display your website name inside Box 2 on Home"
              checked={mobile.showBrandName}
              onCheckedChange={(showBrandName) => onChange({ showBrandName })}
            />
            <ToggleRow
              label="Animated Brand Gradient"
              hint="Smooth shimmering website color gradient on the store name"
              checked={mobile.animateBrandName}
              onCheckedChange={(animateBrandName) => onChange({ animateBrandName })}
            />
            <ToggleRow
              label="Smart Page Title in Box 2"
              hint="Shows clean page name on sub-pages and cycles Category & Brand logo on products (no arrow or Home word)"
              checked={mobile.showBreadcrumbInHeader}
              onCheckedChange={(showBreadcrumbInHeader) =>
                onChange({ showBreadcrumbInHeader })
              }
            />
            <ToggleRow
              label="Header Ambient Glow"
              hint="Soft 4-sided glow using site theme color on Home & live product image color on Product pages"
              checked={mobile.ambientGlow ?? true}
              onCheckedChange={(ambientGlow) => onChange({ ambientGlow })}
            />
            <ToggleRow
              label="Product Page Logo Cycling"
              hint="Cycles Main + Store logo in Box 1 and Category + Brand logo in Box 2 on product pages"
              checked={mobile.productContextHeader ?? true}
              onCheckedChange={(productContextHeader) =>
                onChange({ productContextHeader })
              }
            />
            <ToggleRow
              label="Share Action on Product Pages"
              hint="Adds Share to Box 3 automatically on product detail pages"
              checked={mobile.showShareButton}
              onCheckedChange={(showShareButton) => onChange({ showShareButton })}
            />
            <ToggleRow
              label="Show Location Pill Below"
              hint="Optional city/delivery pill under the 3-box header"
              checked={mobile.showLocation}
              onCheckedChange={(showLocation) => onChange({ showLocation })}
            />
          </div>
        </CardContent>
      </Card>

      {/* Customizable Box 3 Cycling Action Icons */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Box 3 Cycling Icons &amp; Actions</CardTitle>
              <CardDescription>
                Icons appear one by one inside Box 3 with animation. Add, remove, reorder, or change any icon anytime.
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={actions.length >= 6}
              onClick={addAction}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              Add Icon
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {actions.map((act, idx) => (
            <div
              key={act.id}
              className="space-y-2.5 rounded-xl border bg-muted/20 p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={act.enabled}
                    onCheckedChange={(enabled) => updateAction(idx, { enabled })}
                  />
                  <span className="text-xs font-semibold">
                    #{idx + 1} · {act.label}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    disabled={idx === 0}
                    onClick={() => moveAction(idx, -1)}
                    aria-label="Move up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    disabled={idx === actions.length - 1}
                    onClick={() => moveAction(idx, 1)}
                    aria-label="Move down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    disabled={actions.length <= 1}
                    onClick={() => removeAction(idx)}
                    aria-label="Remove icon"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-[11px]">Action</Label>
                  <select
                    value={act.type}
                    onChange={(e) => {
                      const nextType = e.target.value as MobileAction["type"];
                      const preset = ACTION_TYPES.find((a) => a.value === nextType);
                      updateAction(idx, {
                        type: nextType,
                        icon: preset?.defaultIcon ?? act.icon,
                        label: preset?.label.split(" ")[0] ?? act.label,
                      });
                    }}
                    className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    {ACTION_TYPES.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px]">Icon</Label>
                  <IconLibraryPicker
                    value={(act.icon || "sparkles") as IconLibraryKey}
                    onChange={(icon) => updateAction(idx, { icon })}
                    className="h-9 w-full"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px]">
                    {act.type === "custom" ? "Link URL" : "Label"}
                  </Label>
                  {act.type === "custom" ? (
                    <Input
                      value={act.href ?? ""}
                      placeholder="/products"
                      onChange={(e) => updateAction(idx, { href: e.target.value })}
                      className="h-9 text-xs"
                    />
                  ) : (
                    <Input
                      value={act.label}
                      maxLength={24}
                      onChange={(e) => updateAction(idx, { label: e.target.value })}
                      className="h-9 text-xs"
                    />
                  )}
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function ToggleRow({
  label,
  hint,
  checked,
  onCheckedChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border p-3">
      <div className="min-w-0">
        <div className="text-sm font-medium leading-tight">{label}</div>
        <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}
