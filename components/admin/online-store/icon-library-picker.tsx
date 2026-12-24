"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  ICON_LIBRARY,
  IconLibraryGlyph,
  type IconLibraryCategory,
  type IconLibraryKey,
} from "@/lib/site-config/icon-library";
import { cn } from "@/lib/utils";

const CATEGORIES: { key: "all" | IconLibraryCategory; label: string }[] = [
  { key: "all", label: "All" },
  { key: "navigation", label: "Nav" },
  { key: "shopping", label: "Shop" },
  { key: "account", label: "Account" },
  { key: "communication", label: "Contact" },
  { key: "general", label: "More" },
];

interface IconLibraryPickerProps {
  value: string;
  onChange: (icon: IconLibraryKey) => void;
  ariaLabel?: string;
  className?: string;
}

export function IconLibraryPicker({
  value,
  onChange,
  ariaLabel = "Choose icon",
  className,
}: IconLibraryPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | IconLibraryCategory>("all");

  const current = useMemo(
    () => ICON_LIBRARY.find((item) => item.key === value) ?? ICON_LIBRARY[0],
    [value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ICON_LIBRARY.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.key.toLowerCase().includes(q) ||
        item.keywords.some((kw) => kw.includes(q))
      );
    });
  }, [query, category]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={ariaLabel}
          className={cn(
            "h-9 justify-between gap-2 px-2.5 text-xs font-medium",
            className,
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            <IconLibraryGlyph name={current.key} className="h-4 w-4 shrink-0" />
            <span className="truncate">{current.label}</span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[290px] max-w-[calc(100vw-2rem)] p-3"
      >
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search icons..."
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => setCategory(cat.key)}
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors",
                  category === cat.key
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:text-foreground",
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="grid max-h-52 grid-cols-4 gap-1.5 overflow-y-auto pr-0.5">
            {filtered.map((item) => {
              const selected = item.key === current.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    onChange(item.key);
                    setOpen(false);
                  }}
                  title={item.label}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 rounded-lg border p-2 text-[10px] font-medium transition-colors",
                    selected
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-transparent bg-muted/50 text-foreground hover:border-border hover:bg-muted",
                  )}
                >
                  <IconLibraryGlyph name={item.key} className="h-4 w-4" />
                  <span className="max-w-full truncate">{item.label}</span>
                </button>
              );
            })}
            {filtered.length === 0 ? (
              <p className="col-span-4 py-4 text-center text-xs text-muted-foreground">
                No matching icons
              </p>
            ) : null}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
