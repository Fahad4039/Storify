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
 * Click/tap-friendly hint box (`?` icon) beside a figure or note.
 * Uses a controlled Popover instead of a hover-only Tooltip so tapping on
 * mobile opens it reliably and keeps it open until tapped again or tapped
 * outside (preventing the instant-close flicker on touch screens).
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
            "inline-flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground/80 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95",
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
        className="z-[90] w-auto max-w-[260px] rounded-xl border border-border/70 bg-popover px-3.5 py-2.5 text-xs leading-relaxed text-popover-foreground shadow-lg"
      >
        <p className="text-pretty">{text}</p>
      </PopoverContent>
    </Popover>
  );
}
