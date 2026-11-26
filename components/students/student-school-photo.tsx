"use client";

import { useEffect, useState } from "react";
import { Camera } from "lucide-react";
import { fetchStudentSchoolPhotoBlob } from "@/lib/api/student";
import { cn } from "@/lib/utils/cn";

function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return (parts[0]![0] ?? "?").toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

type StudentSchoolPhotoProps = {
  studentId: string;
  name: string;
  hasPhoto: boolean;
  active: boolean;
  schoolId?: string | null;
  size?: "sm" | "md" | "lg" | "card";
  className?: string;
  /** Expose l’URL objet pour la carte scolaire PDF. */
  onUrlChange?: (url: string | null) => void;
};

const sizeBox = {
  sm: "size-9 text-[11px] rounded-full",
  md: "size-10 text-[12px] rounded-full",
  lg: "size-20 text-[22px] rounded-full",
  card: "h-[132px] w-[104px] rounded-[var(--radius-md)] text-[28px]",
} as const;

/**
 * Photo scolaire (bulletin / carte) — distincte de l’avatar compte.
 */
export function StudentSchoolPhoto({
  studentId,
  name,
  hasPhoto,
  active,
  schoolId,
  size = "lg",
  className,
  onUrlChange,
}: StudentSchoolPhotoProps) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!hasPhoto || !studentId) {
      setUrl(null);
      onUrlChange?.(null);
      return;
    }
    let cancelled = false;
    let objectUrl: string | null = null;
    void fetchStudentSchoolPhotoBlob(studentId, schoolId).then((blob) => {
      if (cancelled) return;
      if (!blob || blob.size === 0) {
        setUrl(null);
        onUrlChange?.(null);
        return;
      }
      const next = URL.createObjectURL(blob);
      if (cancelled) {
        URL.revokeObjectURL(next);
        return;
      }
      objectUrl = next;
      setUrl(next);
      onUrlChange?.(next);
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      onUrlChange?.(null);
    };
  }, [hasPhoto, onUrlChange, schoolId, studentId]);

  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden font-semibold tracking-[-0.02em]",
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
      ) : size === "card" ? (
        <span className="flex flex-col items-center gap-1 text-[var(--ios-secondary-label)]">
          <Camera className="size-6 stroke-[1.5]" aria-hidden />
          <span className="text-[10px] font-medium">{initials(name)}</span>
        </span>
      ) : (
        initials(name)
      )}
    </span>
  );
}
