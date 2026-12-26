"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

function Input({
  className,
  type,
  value,
  onFocus,
  onBlur,
  onChange,
  ...props
}: React.ComponentProps<"input">) {
  const isNumber = type === "number";
  // When a controlled numeric field holds 0 and the user backspaces it to "",
  // many forms run `Number(e.target.value) || 0` which would snap "0" right
  // back into the box. Keeping the box visually empty while focused lets the
  // user clear 0 cleanly and type a new number.
  const [clearedZero, setClearedZero] = React.useState(false);

  const isZeroValue =
    isNumber && (value === 0 || value === "0");

  const resolvedValue =
    isNumber && clearedZero && isZeroValue ? "" : value;

  const handleFocus = (event: React.FocusEvent<HTMLInputElement>) => {
    if (isNumber && event.currentTarget.value === "0") {
      event.currentTarget.select();
    }
    onFocus?.(event);
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (isNumber) {
      const raw = event.target.value;
      if (raw === "") {
        setClearedZero(true);
      } else {
        setClearedZero(false);
        if (/^-?0+\d/.test(raw)) {
          const cleaned = raw.replace(/^(-?)0+(?=\d)/, "$1");
          event.target.value = cleaned;
          event.currentTarget.value = cleaned;
        }
      }
    }
    onChange?.(event);
  };

  const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    if (clearedZero) {
      setClearedZero(false);
    }
    onBlur?.(event);
  };

  // data-slot goes after the spread: FormControl passes its own down through
  // Slot, and the store theme finds fields by this one.
  return (
    <input
      type={type}
      className={cn(
        "file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground dark:bg-input/30 border-input h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        "focus-visible:border-ring focus-visible:ring-ring/30 focus-visible:ring-[1px]",
        "aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
        className
      )}
      {...props}
      {...(value !== undefined ? { value: resolvedValue } : {})}
      onFocus={handleFocus}
      onChange={handleChange}
      onBlur={handleBlur}
      data-slot="input"
    />
  );
}

export { Input };
