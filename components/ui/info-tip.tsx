"use client";

import { useState } from "react";
import { HelpCircle } from "lucide-react";
import {
  Popover,
  PopoverArrow,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/**
 * A small (?) helper icon beside a figure or section heading.
 * Uses Popover so mobile touch opens reliably on a single tap without hover
 * flicker, with a directional pointer arrow pointing right at the active (?)
 * icon so the user always sees where the info bubble opened from.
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
            "inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground/75 transition-all hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95",
            open && "bg-primary/15 text-primary ring-2 ring-primary/30",
            className,
          )}
        >
          <HelpCircle aria-hidden="true" className="size-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="center"
        sideOffset={6}
        collisionPadding={12}
        className="z-[140] w-auto max-w-[260px] rounded-xl border-0 bg-foreground px-3 py-2 text-xs leading-relaxed text-background shadow-lg"
      >
        <p className="text-pretty">{text}</p>
        <PopoverArrow
          className="fill-foreground"
          width={12}
          height={6}
        />
      </PopoverContent>
    </Popover>
  );
}
