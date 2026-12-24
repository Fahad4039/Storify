"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { AdminFormStickyHeader } from "@/components/admin/admin-form-sticky-header";
import { Badge } from "@/components/ui/badge";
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
import { toast } from "@/components/ui/toast-notification";
import { TabBar } from "@/components/tab-bar";
import { IconLibraryPicker } from "@/components/admin/online-store/icon-library-picker";
import {
  BOTTOM_BAR_COLOR_MODES,
  BOTTOM_BAR_SIZES,
  BOTTOM_BAR_VARIANTS,
  getDefaultBottomBarSettings,
  normalizeBottomBarSettings,
  type BottomBarColorMode,
  type BottomBarSettings,
  type BottomBarSize,
  type BottomBarTabAction,
  type BottomBarTabConfig,
  type BottomBarVariant,
} from "@/lib/site-config/bottom-bar-config";
import { cn } from "@/lib/utils";

const ACTION_OPTIONS: { value: BottomBarTabAction; label: string; defaultHref: string }[] = [
  { value: "home", label: "Home Page", defaultHref: "/" },
  { value: "products", label: "Shop / All Products", defaultHref: "/products" },
  { value: "search", label: "Search", defaultHref: "/products?focus=search" },
  { value: "categories", label: "Categories", defaultHref: "/categories" },
  { value: "cart", label: "Shopping Cart", defaultHref: "/cart" },
  { value: "wishlist", label: "Wishlist", defaultHref: "/account/wishlist" },
  { value: "notifications", label: "Notifications", defaultHref: "/account/notifications" },
  { value: "menu", label: "Open Menu Drawer", defaultHref: "/" },
  { value: "account", label: "Account / Profile", defaultHref: "/account" },
  { value: "custom", label: "Custom Link", defaultHref: "/" },
];

const STYLE_LABELS: Record<BottomBarVariant, { title: string; hint: string }> = {
  pill: { title: "Pill", hint: "Active tab slides open to show its name" },
  labels: { title: "Labels", hint: "Icons with small names and a gliding dot" },
  action: { title: "Action", hint: "4 icons around a raised center button" },
};

const SIZE_LABELS: Record<BottomBarSize, string> = {
  compact: "Compact",
  normal: "Normal",
  large: "Large",
};

const COLOR_LABELS: Record<BottomBarColorMode, string> = {
  auto: "Auto (Follows Theme)",
  light: "Light",
  dark: "Dark",
};

export function BottomBarStudio() {
  const [config, setConfig] = useState<BottomBarSettings | null>(null);
  const [savedConfig, setSavedConfig] = useState<BottomBarSettings | null>(null);
  const [previewTab, setPreviewTab] = useState<string>("home");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/admin/settings", { method: "GET" });
        const payload = (await res.json()) as {
          success?: boolean;
          data?: { bottomBar?: unknown };
        };
        if (!res.ok || payload.success !== true) throw new Error("load failed");
        const normalized = normalizeBottomBarSettings(payload.data?.bottomBar);
        setConfig(normalized);
        setSavedConfig(normalized);
        setPreviewTab(normalized.tabs.find((t) => t.enabled)?.id ?? "home");
      } catch {
        const fallback = getDefaultBottomBarSettings();
        setConfig(fallback);
        setSavedConfig(fallback);
        toast.error("Could not load bottom bar settings");
      } finally {
        setIsLoading(false);
      }
    };
    void load();
  }, []);

  const isDirty = useMemo(
    () =>
      config !== null &&
      savedConfig !== null &&
      JSON.stringify(config) !== JSON.stringify(savedConfig),
    [config, savedConfig],
  );

  const save = async () => {
    if (!config) return;
    try {
      setIsSaving(true);
      const normalized = normalizeBottomBarSettings(config);
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section: "bottomBar", data: normalized }),
      });
      const payload = (await res.json()) as {
        success?: boolean;
        data?: { bottomBar?: unknown };
      };
      if (!res.ok || payload.success !== true) throw new Error("save failed");
      const next = normalizeBottomBarSettings(payload.data?.bottomBar ?? normalized);
      setConfig(next);
      setSavedConfig(next);
      toast.success("Bottom bar saved");
    } catch {
      toast.error("Could not save bottom bar");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading || !config) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const updateTab = (id: string, patch: Partial<BottomBarTabConfig>) => {
    setConfig((prev) =>
      prev
        ? {
            ...prev,
            tabs: prev.tabs.map((tab) =>
              tab.id === id ? { ...tab, ...patch } : tab,
            ),
          }
        : prev,
    );
  };

  const moveTab = (index: number, direction: -1 | 1) => {
    setConfig((prev) => {
      if (!prev) return prev;
      const target = index + direction;
      if (target < 0 || target >= prev.tabs.length) return prev;
      const next = [...prev.tabs];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return { ...prev, tabs: next };
    });
  };

  const removeTab = (id: string) => {
    setConfig((prev) => {
      if (!prev || prev.tabs.length <= 2) return prev;
      return { ...prev, tabs: prev.tabs.filter((t) => t.id !== id) };
    });
  };

  const addTab = () => {
    setConfig((prev) => {
      if (!prev || prev.tabs.length >= 5) return prev;
      const newId = `tab-${Date.now().toString(36)}`;
      return {
        ...prev,
        tabs: [
          ...prev.tabs,
          {
            id: newId,
            label: "New Tab",
            icon: "explore",
            action: "custom",
            href: "/products",
            enabled: true,
          },
        ],
      };
    });
  };

  const previewTabs = config.tabs
    .filter((tab) => tab.enabled)
    .map((tab) => ({
      id: tab.id,
      label: tab.label,
      icon: tab.icon,
      badge:
        config.showBadges && (tab.action === "cart" || tab.action === "notifications")
          ? 3
          : undefined,
    }));

  const maxTabsForVariant = config.variant === "action" ? 4 : 5;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <AdminFormStickyHeader
        className="!mx-0 -mt-2 border-b-0 px-0 shadow-none md:px-0"
        title="Bottom Bar"
        description="Customize the animated mobile tab bar shown at the bottom of your store."
        status={
          <Badge variant={isDirty ? "secondary" : "default"}>
            {isDirty ? "Unsaved" : "Saved"}
          </Badge>
        }
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!isDirty || isSaving}
              onClick={() => savedConfig && setConfig(savedConfig)}
            >
              Discard
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={() => setConfig(getDefaultBottomBarSettings())}
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!isDirty || isSaving}
              onClick={() => void save()}
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save
            </Button>
          </>
        }
      />

      {/* Live interactive preview */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Live Preview</CardTitle>
              <CardDescription>
                Tap any tab below to test the exact animation shoppers will see on mobile.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="bottom-bar-enabled" className="text-xs font-medium">
                Show on Store
              </Label>
              <Switch
                id="bottom-bar-enabled"
                checked={config.enabled}
                onCheckedChange={(enabled) =>
                  setConfig((prev) => (prev ? { ...prev, enabled } : prev))
                }
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div
            className={cn(
              "flex min-h-[150px] flex-col items-center justify-end rounded-2xl border p-4 transition-colors",
              config.colorMode === "dark"
                ? "bg-gradient-to-br from-neutral-900 via-indigo-950/60 to-neutral-900"
                : config.colorMode === "light"
                  ? "bg-gradient-to-br from-sky-100 via-white to-amber-100"
                  : "bg-gradient-to-br from-primary/15 via-muted to-secondary/30",
              !config.enabled && "opacity-50",
            )}
          >
            {previewTabs.length > 0 ? (
              <TabBar
                tabs={previewTabs}
                variant={config.variant}
                size={config.size}
                colorMode={config.colorMode}
                glassy={config.glassy}
                bgOpacity={config.bgOpacity}
                value={
                  previewTabs.some((t) => t.id === previewTab)
                    ? previewTab
                    : previewTabs[0].id
                }
                onChange={setPreviewTab}
                actionLabel={config.actionLabel}
                actionIcon={config.actionIcon}
                onAction={() => toast.success(`Center button: ${config.actionLabel}`)}
              />
            ) : (
              <p className="text-xs text-muted-foreground">
                Turn on at least one tab below to preview the bar.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Style, Size, Theme & Glass */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Look & Size</CardTitle>
          <CardDescription>
            Pick the animation style, size, and light or dark appearance.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label className="text-xs font-medium">Bar Style</Label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {BOTTOM_BAR_VARIANTS.map((variant) => {
                const active = config.variant === variant;
                return (
                  <button
                    key={variant}
                    type="button"
                    onClick={() =>
                      setConfig((prev) => (prev ? { ...prev, variant } : prev))
                    }
                    className={cn(
                      "rounded-xl border p-3 text-left transition-colors",
                      active
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border hover:bg-muted/50",
                    )}
                  >
                    <p className="text-sm font-semibold">{STYLE_LABELS[variant].title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {STYLE_LABELS[variant].hint}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-xs font-medium">Bar Size</Label>
              <div className="flex flex-wrap gap-1.5">
                {BOTTOM_BAR_SIZES.map((size) => (
                  <Button
                    key={size}
                    type="button"
                    size="sm"
                    variant={config.size === size ? "default" : "outline"}
                    onClick={() =>
                      setConfig((prev) => (prev ? { ...prev, size } : prev))
                    }
                  >
                    {SIZE_LABELS[size]}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-medium">Theme Mode</Label>
              <div className="flex flex-wrap gap-1.5">
                {BOTTOM_BAR_COLOR_MODES.map((mode) => (
                  <Button
                    key={mode}
                    type="button"
                    size="sm"
                    variant={config.colorMode === mode ? "default" : "outline"}
                    onClick={() =>
                      setConfig((prev) =>
                        prev ? { ...prev, colorMode: mode } : prev,
                      )
                    }
                  >
                    {COLOR_LABELS[mode]}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-xl border p-3">
              <div>
                <p className="text-sm font-medium">Frosted Glass Effect</p>
                <p className="text-xs text-muted-foreground">
                  Adds a soft see-through blur behind the bar.
                </p>
              </div>
              <Switch
                checked={config.glassy}
                onCheckedChange={(glassy) =>
                  setConfig((prev) => (prev ? { ...prev, glassy } : prev))
                }
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border p-3">
              <div>
                <p className="text-sm font-medium">Show Count Badges</p>
                <p className="text-xs text-muted-foreground">
                  Show live cart, wishlist, and alert numbers when above 0.
                </p>
              </div>
              <Switch
                checked={config.showBadges}
                onCheckedChange={(showBadges) =>
                  setConfig((prev) => (prev ? { ...prev, showBadges } : prev))
                }
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border p-3">
              <div>
                <p className="text-sm font-medium">Hide on Scroll Down</p>
                <p className="text-xs text-muted-foreground">
                  Glides out with the header when scrolling down and returns on scroll up.
                </p>
              </div>
              <Switch
                checked={config.hideOnScroll}
                onCheckedChange={(hideOnScroll) =>
                  setConfig((prev) => (prev ? { ...prev, hideOnScroll } : prev))
                }
              />
            </div>

            <div className="space-y-2 rounded-xl border p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium">Auto-Hide When Idle</p>
                  <p className="text-xs text-muted-foreground">
                    Hides automatically when there is no scrolling or screen touch.
                  </p>
                </div>
                <Switch
                  checked={config.idleAutoHide}
                  onCheckedChange={(idleAutoHide) =>
                    setConfig((prev) => (prev ? { ...prev, idleAutoHide } : prev))
                  }
                />
              </div>
              {config.idleAutoHide ? (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-muted-foreground">Hide after</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={2}
                      max={15}
                      step={1}
                      value={config.idleHideSeconds}
                      aria-label="Idle auto-hide seconds"
                      onChange={(e) => {
                        const sec = Math.min(15, Math.max(2, Number(e.target.value) || 4));
                        setConfig((prev) => (prev ? { ...prev, idleHideSeconds: sec } : prev));
                      }}
                      className="h-2 w-28 cursor-pointer accent-primary"
                    />
                    <span className="w-8 text-right text-xs font-semibold tabular-nums">
                      {config.idleHideSeconds}s
                    </span>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="space-y-2 rounded-xl border p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium">Background Opacity</p>
                  <p className="text-xs text-muted-foreground">
                    Lower values make the bar more transparent &amp; glassy.
                  </p>
                </div>
                <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums">
                  {config.bgOpacity}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={config.bgOpacity}
                aria-label="Bottom bar background opacity"
                onChange={(e) => {
                  const val = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                  setConfig((prev) => (prev ? { ...prev, bgOpacity: val } : prev));
                }}
                className="h-2 w-full cursor-pointer accent-primary"
              />
            </div>
          </div>

          {config.variant === "action" ? (
            <div className="space-y-3 rounded-xl border bg-muted/30 p-3.5">
              <p className="text-sm font-semibold">Center Action Button</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-xs">Button Name</Label>
                  <Input
                    value={config.actionLabel}
                    onChange={(e) =>
                      setConfig((prev) =>
                        prev ? { ...prev, actionLabel: e.target.value } : prev,
                      )
                    }
                    placeholder="Shop"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Link</Label>
                  <Input
                    value={config.actionHref}
                    onChange={(e) =>
                      setConfig((prev) =>
                        prev ? { ...prev, actionHref: e.target.value } : prev,
                      )
                    }
                    placeholder="/products"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Icon</Label>
                  <IconLibraryPicker
                    value={config.actionIcon}
                    onChange={(actionIcon) =>
                      setConfig((prev) =>
                        prev ? { ...prev, actionIcon } : prev,
                      )
                    }
                    className="w-full"
                  />
                </div>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Tab list & order */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Tabs & Order</CardTitle>
              <CardDescription>
                Arrange your buttons, rename them, and pick icons from the icon library.
                {config.variant === "action"
                  ? " Action style shows the first 4 enabled tabs."
                  : " Up to 5 enabled tabs are shown."}
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={config.tabs.length >= maxTabsForVariant}
              onClick={addTab}
            >
              <Plus className="h-4 w-4" />
              Add Tab
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {config.tabs.map((tab, index) => (
            <div
              key={tab.id}
              className={cn(
                "space-y-3 rounded-xl border p-3 transition-opacity",
                !tab.enabled && "opacity-60",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={tab.enabled}
                    onCheckedChange={(enabled) => updateTab(tab.id, { enabled })}
                    aria-label={`Enable ${tab.label}`}
                  />
                  <span className="text-sm font-semibold">
                    {index + 1}. {tab.label || "Tab"}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    disabled={index === 0}
                    onClick={() => moveTab(index, -1)}
                    aria-label="Move up"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    disabled={index === config.tabs.length - 1}
                    onClick={() => moveTab(index, 1)}
                    aria-label="Move down"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    disabled={config.tabs.length <= 2}
                    onClick={() => removeTab(tab.id)}
                    aria-label="Remove tab"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-xs">Label</Label>
                  <Input
                    value={tab.label}
                    onChange={(e) => updateTab(tab.id, { label: e.target.value })}
                    placeholder="Tab name"
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Icon</Label>
                  <IconLibraryPicker
                    value={tab.icon}
                    onChange={(icon) => updateTab(tab.id, { icon })}
                    className="w-full"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Opens</Label>
                  <select
                    value={tab.action}
                    onChange={(e) => {
                      const nextAction = e.target.value as BottomBarTabAction;
                      const match = ACTION_OPTIONS.find((a) => a.value === nextAction);
                      updateTab(tab.id, {
                        action: nextAction,
                        href: match?.defaultHref ?? tab.href,
                      });
                    }}
                    className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/30"
                  >
                    {ACTION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {tab.action === "custom" ? (
                <div className="space-y-1">
                  <Label className="text-xs">Custom Page Link</Label>
                  <Input
                    value={tab.href}
                    onChange={(e) => updateTab(tab.id, { href: e.target.value })}
                    placeholder="/collections or /contact"
                    className="h-9 text-xs"
                  />
                </div>
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
