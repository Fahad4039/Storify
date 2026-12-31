"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Lock,
  Pencil,
  Plus,
  Search,
  Store,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useFallbackTranslator } from "@/hooks/use-fallback-translator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  BADGE_ICON_CATALOG,
  BadgeIcon,
  type SystemBadgeKey,
} from "@/lib/products/badge-icons";
import { cn } from "@/lib/utils";

export type AdminProductBadge = ProductBadgeItem;

export interface ProductBadgeItem {
  _id: string;
  name: string;
  slug: string;
  icon?: string;
  color: string;
  textColor: string;
  isActive: boolean;
  allowSellers: boolean;
  displayOrder: number;
  isSystem?: boolean;
  systemKey?: SystemBadgeKey | null;
}

const PRESET_COLORS = [
  { label: "Rose", bg: "#e11d48", text: "#ffffff" },
  { label: "Blue", bg: "#2563eb", text: "#ffffff" },
  { label: "Amber", bg: "#d97706", text: "#ffffff" },
  { label: "Violet", bg: "#7c3aed", text: "#ffffff" },
  { label: "Emerald", bg: "#10b981", text: "#ffffff" },
  { label: "Orange", bg: "#f97316", text: "#ffffff" },
  { label: "Obsidian", bg: "#111827", text: "#ffffff" },
  { label: "Gold", bg: "#eab308", text: "#111827" },
];

function IconPickerGrid({
  selectedIcon,
  onSelect,
  searchPlaceholder,
  noIconLabel,
}: {
  selectedIcon: string;
  onSelect: (iconId: string) => void;
  searchPlaceholder: string;
  noIconLabel: string;
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return BADGE_ICON_CATALOG;
    return BADGE_ICON_CATALOG.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q),
    );
  }, [query]);

  return (
    <div className="space-y-2.5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={searchPlaceholder}
          className="h-9 pl-9 pr-8 text-sm"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      <div className="max-h-52 overflow-y-auto rounded-xl border border-border/60 bg-muted/20 p-2">
        <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-7">
          <button
            type="button"
            onClick={() => onSelect("")}
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-lg border p-2 text-[10px] font-medium transition-all",
              !selectedIcon
                ? "border-primary bg-primary/10 text-primary"
                : "border-transparent bg-background/70 text-muted-foreground hover:border-border hover:text-foreground",
            )}
            title={noIconLabel}
          >
            <X className="h-4 w-4" />
            <span className="max-w-full truncate">{noIconLabel}</span>
          </button>

          {filtered.map((entry) => {
            const IconComp = entry.icon;
            const active = selectedIcon.toLowerCase() === entry.id.toLowerCase();
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onSelect(entry.id)}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-lg border p-2 text-[10px] font-medium transition-all",
                  active
                    ? "border-primary bg-primary/10 text-primary shadow-xs"
                    : "border-transparent bg-background/70 text-foreground/80 hover:border-border hover:bg-background",
                )}
                title={entry.label}
              >
                <IconComp className="h-4 w-4 shrink-0" />
                <span className="max-w-full truncate">{entry.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ProductBadgesManager() {
  const t = useTranslations();
  const tf = useFallbackTranslator(t);
  const [badges, setBadges] = useState<ProductBadgeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Create form state
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("Tag");
  const [color, setColor] = useState("#10b981");
  const [textColor, setTextColor] = useState("#ffffff");
  const [allowSellers, setAllowSellers] = useState(true);

  // Edit dialog state
  const [editing, setEditing] = useState<ProductBadgeItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editIcon, setEditIcon] = useState("");
  const [editColor, setEditColor] = useState("#10b981");
  const [editTextColor, setEditTextColor] = useState("#ffffff");
  const [editAllowSellers, setEditAllowSellers] = useState(false);
  const [editActive, setEditActive] = useState(true);

  const loadBadges = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/product-badges", { cache: "no-store" });
      const data = await res.json();
      if (data?.success && Array.isArray(data?.data?.badges)) {
        setBadges(data.data.badges);
      }
    } catch {
      toast.error("Failed to load badges");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBadges();
  }, [loadBadges]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Enter a badge name");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/product-badges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          icon,
          color,
          textColor,
          allowSellers,
          isActive: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.message || "Failed to create badge");
        return;
      }
      toast.success(`Badge "${trimmed}" created`);
      setName("");
      setIcon("Tag");
      await loadBadges();
    } catch {
      toast.error("Failed to create badge");
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (badge: ProductBadgeItem) => {
    setEditing(badge);
    setEditName(badge.name);
    setEditIcon(badge.icon || "");
    setEditColor(badge.color);
    setEditTextColor(badge.textColor);
    setEditAllowSellers(badge.allowSellers);
    setEditActive(badge.isActive);
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    const trimmed = editName.trim();
    if (!trimmed) {
      toast.error("Badge text cannot be empty");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/product-badges/${editing._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          icon: editIcon,
          color: editColor,
          textColor: editTextColor,
          allowSellers: editAllowSellers,
          isActive: editActive,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.message || "Failed to update badge");
        return;
      }
      toast.success("Badge updated");
      setEditing(null);
      await loadBadges();
    } catch {
      toast.error("Failed to update badge");
    } finally {
      setSaving(false);
    }
  };

  const toggleField = async (
    badge: ProductBadgeItem,
    field: "isActive" | "allowSellers",
    value: boolean,
  ) => {
    try {
      const res = await fetch(`/api/product-badges/${badge._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: value }),
      });
      if (!res.ok) {
        toast.error("Update failed");
        return;
      }
      setBadges((prev) =>
        prev.map((b) => (b._id === badge._id ? { ...b, [field]: value } : b)),
      );
    } catch {
      toast.error("Update failed");
    }
  };

  const handleDelete = async (badge: ProductBadgeItem) => {
    if (badge.isSystem || badge.systemKey) {
      toast.error("Default badges are locked and cannot be deleted.");
      return;
    }
    try {
      const res = await fetch(`/api/product-badges/${badge._id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.message || "Failed to delete badge");
        return;
      }
      toast.success("Badge deleted");
      setBadges((prev) => prev.filter((b) => b._id !== badge._id));
    } catch {
      toast.error("Failed to delete badge");
    }
  };

  const systemBadges = badges.filter((b) => b.isSystem || b.systemKey);
  const customBadges = badges.filter((b) => !b.isSystem && !b.systemKey);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Tag className="h-6 w-6 text-primary" />
            {tf("admin.sidebar.productBadges", "Product Badges")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {tf(
              "admin.productBadges.subtitle",
              "Manage locked storefront badges (Discount, Pre-order, Featured, Digital) and create custom badges with icons.",
            )}
          </p>
        </div>
      </div>

      {/* Default Locked System Badges */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Lock className="h-4 w-4 text-muted-foreground" />
            {tf("admin.productBadges.defaultTitle", "Default Storefront Badges (Locked)")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-16 animate-pulse rounded-xl border border-border/50 bg-muted/40"
                />
              ))}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {systemBadges.map((badge) => (
                <div
                  key={badge._id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-card p-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      style={{
                        backgroundColor: badge.color,
                        color: badge.textColor,
                      }}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold shadow-xs"
                    >
                      <BadgeIcon name={badge.icon} className="h-3.5 w-3.5 shrink-0" />
                      <span>{badge.name}</span>
                    </span>
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                        <Lock className="h-3 w-3" />
                        {tf("admin.productBadges.locked", "Default · Cannot delete")}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEdit(badge)}
                      className="h-8 gap-1.5 rounded-lg px-2.5 text-xs"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {tf("common.edit", "Edit")}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Custom Badge */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Plus className="h-4 w-4" />
            {tf("admin.productBadges.createTitle", "Create Custom Badge")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="badge-name">
                  {tf("admin.productBadges.badgeText", "Badge Text")}
                </Label>
                <Input
                  id="badge-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={40}
                  placeholder="e.g. Best Seller, Limited, Official"
                />
              </div>

              <div className="space-y-1.5">
                <Label>{tf("admin.productBadges.colors", "Colors")}</Label>
                <div className="flex flex-wrap items-center gap-2">
                  {PRESET_COLORS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setColor(preset.bg);
                        setTextColor(preset.text);
                      }}
                      style={{ backgroundColor: preset.bg }}
                      className={cn(
                        "flex h-7 w-7 items-center justify-center rounded-full border-2 transition-transform hover:scale-110",
                        color.toLowerCase() === preset.bg.toLowerCase()
                          ? "border-foreground"
                          : "border-transparent",
                      )}
                      title={preset.label}
                    >
                      {color.toLowerCase() === preset.bg.toLowerCase() ? (
                        <Check className="h-3.5 w-3.5" style={{ color: preset.text }} />
                      ) : null}
                    </button>
                  ))}
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="h-7 w-8 cursor-pointer rounded border border-border bg-transparent"
                    aria-label="Background color"
                  />
                  <input
                    type="color"
                    value={textColor}
                    onChange={(e) => setTextColor(e.target.value)}
                    className="h-7 w-8 cursor-pointer rounded border border-border bg-transparent"
                    aria-label="Text color"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>{tf("admin.productBadges.preview", "Live Preview")}</Label>
                <div className="flex h-10 items-center rounded-xl border border-dashed border-border/80 bg-muted/20 px-3">
                  <span
                    style={{ backgroundColor: color, color: textColor }}
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold shadow-xs"
                  >
                    <BadgeIcon name={icon} className="h-3.5 w-3.5 shrink-0" />
                    <span>{name.trim() || "Badge Preview"}</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>{tf("admin.productBadges.selectIcon", "Choose Icon")}</Label>
              <IconPickerGrid
                selectedIcon={icon}
                onSelect={setIcon}
                searchPlaceholder={tf("admin.productBadges.searchIcons", "Search icons (e.g. award, clock, download, coin)...")}
                noIconLabel={tf("admin.productBadges.noIcon", "None")}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <Switch
                  checked={allowSellers}
                  onCheckedChange={setAllowSellers}
                />
                <Store className="h-4 w-4" />
                <span>{tf("admin.productBadges.allowSellers", "Allow sellers to use this badge")}</span>
              </label>

              <Button type="submit" disabled={saving} className="gap-1.5">
                <Plus className="h-4 w-4" />
                {saving
                  ? tf("common.saving", "Saving...")
                  : tf("admin.productBadges.createButton", "Add Badge")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Custom Badges List */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            {tf("admin.productBadges.customTitle", "Custom Badges")} ({customBadges.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {customBadges.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {tf("admin.productBadges.emptyCustom", "No custom badges yet. Create one above.")}
            </p>
          ) : (
            <div className="divide-y divide-border/60">
              {customBadges.map((badge) => (
                <div
                  key={badge._id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-3">
                    <span
                      style={{
                        backgroundColor: badge.color,
                        color: badge.textColor,
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold shadow-xs"
                    >
                      <BadgeIcon name={badge.icon} className="h-3.5 w-3.5 shrink-0" />
                      <span>{badge.name}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">/{badge.slug}</span>
                  </div>

                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Switch
                        checked={badge.allowSellers}
                        onCheckedChange={(v) => void toggleField(badge, "allowSellers", v)}
                      />
                      <span>{tf("admin.productBadges.sellers", "Sellers")}</span>
                    </label>
                    <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Switch
                        checked={badge.isActive}
                        onCheckedChange={(v) => void toggleField(badge, "isActive", v)}
                      />
                      <span>{tf("common.active", "Active")}</span>
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => openEdit(badge)}
                      aria-label="Edit badge"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => void handleDelete(badge)}
                      className="text-destructive hover:text-destructive"
                      aria-label="Delete badge"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Badge Dialog */}
      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {editing?.isSystem ? <Lock className="h-4 w-4 text-muted-foreground" /> : null}
              {tf("admin.productBadges.editTitle", "Edit Badge")}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 py-4">
              <span
                style={{ backgroundColor: editColor, color: editTextColor }}
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-xs"
              >
                <BadgeIcon name={editIcon} className="h-3.5 w-3.5 shrink-0" />
                <span>{editName.trim() || "Badge"}</span>
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-badge-name">
                  {tf("admin.productBadges.badgeText", "Badge Text")}
                </Label>
                <Input
                  id="edit-badge-name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  maxLength={40}
                />
              </div>

              <div className="space-y-1.5">
                <Label>{tf("admin.productBadges.colors", "Colors")}</Label>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="color"
                    value={editColor}
                    onChange={(e) => setEditColor(e.target.value)}
                    className="h-9 w-12 cursor-pointer rounded border border-border bg-transparent"
                  />
                  <input
                    type="color"
                    value={editTextColor}
                    onChange={(e) => setEditTextColor(e.target.value)}
                    className="h-9 w-12 cursor-pointer rounded border border-border bg-transparent"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>{tf("admin.productBadges.selectIcon", "Choose Icon")}</Label>
              <IconPickerGrid
                selectedIcon={editIcon}
                onSelect={setEditIcon}
                searchPlaceholder={tf("admin.productBadges.searchIcons", "Search icons...")}
                noIconLabel={tf("admin.productBadges.noIcon", "None")}
              />
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={editActive} onCheckedChange={setEditActive} />
                <span>{tf("common.active", "Active")}</span>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={editAllowSellers} onCheckedChange={setEditAllowSellers} />
                <span>{tf("admin.productBadges.allowSellers", "Allow sellers")}</span>
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditing(null)}>
              {tf("common.cancel", "Cancel")}
            </Button>
            <Button type="button" onClick={() => void handleSaveEdit()} disabled={saving}>
              {saving ? tf("common.saving", "Saving...") : tf("common.save", "Save Changes")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
