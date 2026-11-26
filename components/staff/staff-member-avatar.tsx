"use client";

import { useEffect, useState } from "react";
import { fetchStaffAvatarBlob } from "@/lib/api/staff";
import { cn } from "@/lib/utils/cn";

function staffInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return (parts[0]![0] ?? "?").toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

type StaffMemberAvatarProps = {
  staffId: string;
  name: string;
  active: boolean;
  hasAvatar?: boolean;
  schoolId?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const sizeBox = {
  sm: "size-9 text-[11px]",
  md: "size-10 text-[12px]",
  lg: "size-20 text-[22px]",
} as const;

/**
 * Avatar fiche Staff : photo du compte lié si présente, sinon initiales.
 */
export function StaffMemberAvatar({
  staffId,
  name,
  active,
  hasAvatar = false,
  schoolId,
  size = "md",
  className,
}: StaffMemberAvatarProps) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!hasAvatar || !staffId) {
      setUrl(null);
      return;
    }
    let cancelled = false;
    let objectUrl: string | null = null;
    void fetchStaffAvatarBlob(staffId, schoolId).then((blob) => {
      if (cancelled) return;
      if (!blob || blob.size === 0) {
        setUrl(null);
        return;
      }
      const next = URL.createObjectURL(blob);
      if (cancelled) {
        URL.revokeObjectURL(next);
        return;
      }
      objectUrl = next;
      setUrl(next);
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [hasAvatar, schoolId, staffId]);

  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold tracking-[-0.02em]",
        sizeBox[size],
        active
          ? "bg-[var(--ios-info-soft)] text-[var(--ios-blue)] ring-1 ring-[color-mix(in_srgb,var(--ios-blue)_16%,transparent)]"
          : "bg-[var(--ios-fill)] text-[var(--ios-secondary-label)]",
        className,
      )}
      aria-hidden
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="size-full object-cover" />
      ) : (
        staffInitials(name)
      )}
    </span>
  );
}
