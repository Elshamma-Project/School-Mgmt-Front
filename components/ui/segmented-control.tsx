"use client";

import { cn } from "@/lib/utils/cn";

export type SegmentOption<T extends string> = {
  value: T;
  label: string;
};

type SegmentedControlProps<T extends string> = {
  value: T;
  onChange: (value: T) => void;
  options: SegmentOption<T>[];
  ariaLabel: string;
  className?: string;
  /** `onDark` = lisible sur fond navy (auth héros). */
  tone?: "default" | "onDark";
};

/** Contrôle segmenté style iOS (FR|EN, filtres, etc.). */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  className,
  tone = "default",
}: SegmentedControlProps<T>) {
  const onDark = tone === "onDark";

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex rounded-[var(--radius-sm)] p-0.5",
        onDark ? "bg-white/12 ring-1 ring-white/20" : "bg-[var(--ios-fill)]",
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "pressable min-w-10 shrink-0 whitespace-nowrap rounded-[var(--radius-xs)] px-2.5 py-1.5 text-[var(--text-footnote)] font-semibold transition-colors focus-visible:shadow-[var(--focus-ring)]",
              onDark
                ? active
                  ? "bg-[#F5C518] text-[#0A1E44] shadow-none"
                  : "text-white/75 hover:text-white"
                : active
                  ? "bg-[var(--ios-card)] text-[var(--ios-label)] shadow-[var(--ios-shadow-sm)]"
                  : "text-[var(--ios-secondary-label)]",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
