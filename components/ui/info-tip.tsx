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
 * flicker, with a clean neutral trigger (no primary-color ring) and a
 * properly inset pointer arrow anchored to the flat edge of the bubble.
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
            "inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground/75 transition-colors hover:text-foreground focus-visible:outline-none active:scale-95",
            open && "text-foreground",
            className,
          )}
        >
          <HelpCircle aria-hidden="true" className="size-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="center"
        sideOffset={7}
        collisionPadding={12}
        arrowPadding={14}
        className="z-[140] w-auto max-w-[260px] rounded-lg border-0 bg-foreground px-3 py-2 text-xs leading-relaxed text-background shadow-md"
      >
        <p className="text-pretty">{text}</p>
        <PopoverArrow
          className="fill-foreground"
          width={10}
          height={5}
        />
      </PopoverContent>
    </Popover>
  );
}
