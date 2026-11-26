import { cn } from "@/lib/utils/cn";

function initialsOf(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return (parts[0]![0] ?? "?").toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

type StudentInitialsAvatarProps = {
  name: string;
  active: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const sizeBox = {
  sm: "size-9 text-[11px]",
  md: "size-10 text-[12px]",
  lg: "size-20 text-[22px]",
} as const;

/** Pastille initiales élève (photo scolaire = autre flux bulletin). */
export function StudentInitialsAvatar({
  name,
  active,
  size = "md",
  className,
}: StudentInitialsAvatarProps) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-semibold tracking-[-0.02em]",
        sizeBox[size],
        active
          ? "bg-[var(--ios-info-soft)] text-[var(--ios-blue)] ring-1 ring-[color-mix(in_srgb,var(--ios-blue)_16%,transparent)]"
          : "bg-[var(--ios-fill)] text-[var(--ios-secondary-label)]",
        className,
      )}
      aria-hidden
    >
      {initialsOf(name)}
    </span>
  );
}
