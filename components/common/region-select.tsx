"use client";

import { useId, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { STATES, type RegionOption } from "@/lib/intl/country-options";
import { countryCodeForValue } from "@/lib/intl/country-availability";
import { cn } from "@/lib/utils";

type RegionSelectProps = {
  id?: string;
  /**
   * The country the address is in, as either an ISO-2 code or a country name —
   * checkout stores names, the onboarding wizard stores codes.
   */
  country: string;
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  /** Placeholder for the picker's search box. */
  searchPlaceholder?: string;
  /** Shown when the search matches no region. */
  emptyText?: string;
  disabled?: boolean;
  className?: string;
  /**
   * Rendered as `autocomplete` on the free-text fallback. The picker is a
   * button, which autofill has nothing to write into.
   */
  autoComplete?: string;
  /** Pass `true` when rendered inside a Dialog or Sheet so the list scrolls cleanly. */
  modal?: boolean;
};

/**
 * Resolve the subdivision list for a country given either representation of it.
 * Returns an empty list for the countries we have no list for, which is the
 * signal to fall back to free text.
 */
export function regionsForCountry(country: string): RegionOption[] {
  const code = countryCodeForValue(country);
  if (!code) return [];
  return STATES[code] ?? [];
}

/**
 * State/province/district picker for address forms.
 */
export function RegionSelect({
  id,
  country,
  value,
  onChange,
  label,
  placeholder,
  searchPlaceholder = "Search...",
  emptyText = "No results found",
  disabled = false,
  className,
  autoComplete,
  modal = false,
}: RegionSelectProps) {
  const regions = useMemo(() => regionsForCountry(country), [country]);
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  const matchedRegion = useMemo(
    () =>
      regions.find(
        (region) =>
          region.label.trim().toLowerCase() === value.trim().toLowerCase(),
      ),
    [regions, value],
  );

  const options = useMemo(() => {
    const list = regions.map((region) => ({
      value: region.label,
      label: region.label,
      keywords: region.value,
    }));
    if (value && !matchedRegion) {
      return [{ value, label: value }, ...list];
    }
    return list;
  }, [regions, value, matchedRegion]);

  if (regions.length === 0) {
    return (
      <div className={cn("relative", className)}>
        <Input
          id={fieldId}
          value={value}
          disabled={disabled}
          autoComplete={autoComplete}
          placeholder=" "
          className="peer h-14 rounded-lg pt-6 pb-1.5 text-base placeholder-transparent"
          onChange={(event) => onChange(event.target.value)}
        />
        <label
          htmlFor={fieldId}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground transition-all duration-150 peer-focus:top-2 peer-focus:translate-y-0 peer-focus:text-xs peer-[:not(:placeholder-shown)]:top-2 peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:text-xs"
        >
          {label}
        </label>
      </div>
    );
  }

  return (
    <div className={cn("relative", className)}>
      <SearchableSelect
        id={fieldId}
        options={options}
        ariaLabel={label}
        value={matchedRegion?.label ?? value}
        onValueChange={onChange}
        disabled={disabled}
        placeholder={placeholder ?? ""}
        searchPlaceholder={searchPlaceholder}
        emptyText={emptyText}
        modal={modal}
        className="h-14 items-end rounded-input pt-6 pb-1.5 [&>span]:text-base"
      />
      <span className="pointer-events-none absolute left-3 top-2 z-10 text-xs text-muted-foreground">
        {label}
      </span>
    </div>
  );
}
