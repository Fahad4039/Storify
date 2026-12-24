"use client";

import { useCallback, useEffect, useState } from "react";
import { Award, Edit2, Plus, Trash2, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "@/components/ui/toast-notification";

export interface AdminProductBadge {
  _id: string;
  name: string;
  slug: string;
  color: string;
  textColor: string;
  isActive: boolean;
  allowSellers: boolean;
  displayOrder: number;
}

const QUICK_PRESETS = [
  { name: "Best Seller", color: "#f59e0b", textColor: "#ffffff" },
  { name: "Top Rated", color: "#10b981", textColor: "#ffffff" },
  { name: "Trending", color: "#ec4899", textColor: "#ffffff" },
  { name: "Limited Edition", color: "#6366f1", textColor: "#ffffff" },
  { name: "New Drop", color: "#0ea5e9", textColor: "#ffffff" },
];

export function ProductBadgesManager() {
  const [badges, setBadges] = useState<AdminProductBadge[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Create form state
  const [name, setName] = useState("");
  const [color, setColor] = useState("#10b981");
  const [textColor, setTextColor] = useState("#ffffff");
  const [allowSellers, setAllowSellers] = useState(true);
  const [isActive, setIsActive] = useState(true);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState("#10b981");
  const [editTextColor, setEditTextColor] = useState("#ffffff");

  const fetchBadges = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/product-badges", { cache: "no-store" });
      const json = await res.json();
      const list = json?.data?.badges ?? json?.badges ?? [];
      setBadges(Array.isArray(list) ? list : []);
    } catch {
      toast.error("Failed to load product badges");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchBadges();
  }, [fetchBadges]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Please enter a badge name");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/product-badges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          color,
          textColor,
          isActive,
          allowSellers,
          displayOrder: badges.length,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json?.error || "Could not create badge");
        return;
      }
      const created = json?.data?.badge ?? json?.badge;
      if (created) {
        setBadges((prev) => [...prev, created]);
      } else {
        await fetchBadges();
      }
      setName("");
      toast.success(`Badge "${trimmed}" created`);
    } catch {
      toast.error("Could not create badge");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPreset = async (preset: (typeof QUICK_PRESETS)[number]) => {
    if (badges.some((b) => b.name.toLowerCase() === preset.name.toLowerCase())) {
      toast.info(`"${preset.name}" already exists`);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/product-badges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...preset,
          isActive: true,
          allowSellers: true,
          displayOrder: badges.length,
        }),
      });
      if (res.ok) {
        await fetchBadges();
        toast.success(`Added "${preset.name}"`);
      } else {
        toast.error(`Could not add "${preset.name}"`);
      }
    } catch {
      toast.error(`Could not add "${preset.name}"`);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (
    badge: AdminProductBadge,
    field: "isActive" | "allowSellers",
    value: boolean,
  ) => {
    setBadges((prev) =>
      prev.map((b) => (b._id === badge._id ? { ...b, [field]: value } : b)),
    );
    try {
      const res = await fetch(`/api/product-badges/${badge._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: value }),
      });
      if (!res.ok) {
        await fetchBadges();
        toast.error("Failed to update badge");
      }
    } catch {
      await fetchBadges();
      toast.error("Failed to update badge");
    }
  };

  const startEdit = (badge: AdminProductBadge) => {
    setEditingId(badge._id);
    setEditName(badge.name);
    setEditColor(badge.color);
    setEditTextColor(badge.textColor);
  };

  const saveEdit = async (id: string) => {
    const trimmed = editName.trim();
    if (!trimmed) return;
    try {
      const res = await fetch(`/api/product-badges/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          color: editColor,
          textColor: editTextColor,
        }),
      });
      if (res.ok) {
        setBadges((prev) =>
          prev.map((b) =>
            b._id === id
              ? { ...b, name: trimmed, color: editColor, textColor: editTextColor }
              : b,
          ),
        );
        setEditingId(null);
        toast.success("Badge updated");
      } else {
        toast.error("Failed to update badge");
      }
    } catch {
      toast.error("Failed to update badge");
    }
  };

  const handleDelete = async (badge: AdminProductBadge) => {
    if (!window.confirm(`Delete badge "${badge.name}"? It will also be removed from products.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/product-badges/${badge._id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setBadges((prev) => prev.filter((b) => b._id !== badge._id));
        toast.success(`Deleted "${badge.name}"`);
      } else {
        toast.error("Failed to delete badge");
      }
    } catch {
      toast.error("Failed to delete badge");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Award className="h-6 w-6 text-primary" />
          Product Badges
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Create custom badges like Best Seller or Top Rated, and choose whether sellers can assign them to their products.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add New Badge</CardTitle>
          <CardDescription>
            Badges appear smoothly one-by-one on product cards and product pages.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="badge-name">Badge Name</Label>
              <Input
                id="badge-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Best Seller, Top Rated, Trending"
                maxLength={40}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="badge-color">Badge Color</Label>
              <div className="flex items-center gap-2">
                <input
                  id="badge-color"
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-10 w-12 cursor-pointer rounded-md border bg-transparent p-1"
                />
                <Input
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="badge-text-color">Text Color</Label>
              <div className="flex items-center gap-2">
                <input
                  id="badge-text-color"
                  type="color"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                  className="h-10 w-12 cursor-pointer rounded-md border bg-transparent p-1"
                />
                <Input
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                  className="font-mono text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border px-3 py-2">
              <Label htmlFor="badge-active" className="cursor-pointer text-sm">
                Active
              </Label>
              <Switch
                id="badge-active"
                checked={isActive}
                onCheckedChange={setIsActive}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border px-3 py-2">
              <Label htmlFor="badge-sellers" className="cursor-pointer text-sm">
                Allow Sellers
              </Label>
              <Switch
                id="badge-sellers"
                checked={allowSellers}
                onCheckedChange={setAllowSellers}
              />
            </div>

            <div className="flex items-center gap-3 sm:col-span-2">
              <span
                className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold shadow-sm"
                style={{ backgroundColor: color, color: textColor }}
              >
                {name.trim() || "Preview"}
              </span>
              <Button type="submit" disabled={saving} className="ml-auto gap-1.5">
                <Plus className="h-4 w-4" />
                Add Badge
              </Button>
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t">
            <span className="text-xs text-muted-foreground">Quick add:</span>
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                disabled={saving}
                onClick={() => void handleQuickPreset(preset)}
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition hover:bg-muted"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: preset.color }}
                />
                + {preset.name}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">All Badges ({badges.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Loading badges...</p>
          ) : badges.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No badges yet. Add one above or tap a quick preset.
            </p>
          ) : (
            <div className="divide-y">
              {badges.map((badge) => {
                const isEditing = editingId === badge._id;
                return (
                  <div
                    key={badge._id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {isEditing ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="h-8 w-40 text-sm"
                            maxLength={40}
                          />
                          <input
                            type="color"
                            value={editColor}
                            onChange={(e) => setEditColor(e.target.value)}
                            className="h-8 w-9 cursor-pointer rounded border p-0.5"
                            title="Badge color"
                          />
                          <input
                            type="color"
                            value={editTextColor}
                            onChange={(e) => setEditTextColor(e.target.value)}
                            className="h-8 w-9 cursor-pointer rounded border p-0.5"
                            title="Text color"
                          />
                        </div>
                      ) : (
                        <span
                          className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold shadow-sm"
                          style={{ backgroundColor: badge.color, color: badge.textColor }}
                        >
                          {badge.name}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      <label className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>Active</span>
                        <Switch
                          checked={badge.isActive}
                          onCheckedChange={(v) => void handleToggle(badge, "isActive", v)}
                        />
                      </label>
                      <label className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>Sellers</span>
                        <Switch
                          checked={badge.allowSellers}
                          onCheckedChange={(v) => void handleToggle(badge, "allowSellers", v)}
                        />
                      </label>

                      {isEditing ? (
                        <div className="flex items-center gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => void saveEdit(badge._id)}
                            aria-label="Save badge"
                          >
                            <Check className="h-4 w-4 text-emerald-600" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setEditingId(null)}
                            aria-label="Cancel edit"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => startEdit(badge)}
                            aria-label={`Edit ${badge.name}`}
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => void handleDelete(badge)}
                            aria-label={`Delete ${badge.name}`}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
