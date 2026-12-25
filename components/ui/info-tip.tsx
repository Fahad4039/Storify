"use client";

import { useState } from "react";
import { HelpCircle } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/**
 * Stable click/tap hint popover (`?` / info trigger).
 * Uses Radix Popover instead of Tooltip so mobile taps open cleanly and stay
 * open until tapped again or tapped outside — never flickering or closing on release.
 */
export function InfoTip({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={text}
          aria-expanded={open}
          onClick={(event) => {
            event.stopPropagation();
          }}
          className={cn(
            "inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground/75 transition-colors hover:text-foreground active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            className,
          )}
        >
          <HelpCircle aria-hidden="true" className="size-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="center"
        sideOffset={8}
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="z-[110] w-auto max-w-[260px] rounded-xl border border-border/60 bg-popover/95 px-3 py-2 text-xs leading-relaxed text-popover-foreground shadow-lg backdrop-blur-md"
      >
        {text}
      </PopoverContent>
    </Popover>
  );
}
