"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Camera } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  fetchStudentSchoolPhotoBlob,
  uploadStudentSchoolPhoto,
  type StudentResponse,
} from "@/lib/api/student";
import { notify } from "@/lib/ui/notify";
import { cn } from "@/lib/utils/cn";
import { ApiError } from "@/types/api";

function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return (parts[0]![0] ?? "?").toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export type StudentSchoolPhotoHandle = {
  openPicker: () => void;
};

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
  /** Affiche l’action pour poser / changer la photo scolaire. */
  editable?: boolean;
  onUploaded?: (student: StudentResponse) => void;
  onBusyChange?: (busy: boolean) => void;
};

const sizeBox = {
  sm: "size-9 text-[11px] rounded-full",
  md: "size-10 text-[12px] rounded-full",
  lg: "size-20 text-[22px] rounded-full",
  card: "h-[132px] w-[104px] rounded-[var(--radius-md)] text-[28px]",
} as const;

/** Aligné sur le back (`SCHOOL_PHOTO_MAX_BYTES`). */
const MAX_BYTES = 512 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * Photo scolaire (bulletin / carte) — distincte de l’avatar compte.
 */
export const StudentSchoolPhoto = forwardRef<
  StudentSchoolPhotoHandle,
  StudentSchoolPhotoProps
>(function StudentSchoolPhoto(
  {
    studentId,
    name,
    hasPhoto,
    active,
    schoolId,
    size = "lg",
    className,
    onUrlChange,
    editable = false,
    onUploaded,
    onBusyChange,
  },
  ref,
) {
  const t = useTranslations("students.detail");
  const tAuth = useTranslations("auth");
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);

  useImperativeHandle(ref, () => ({
    openPicker: () => {
      if (!editable || busy) return;
      inputRef.current?.click();
    },
  }));

  useEffect(() => {
    if ((!hasPhoto && revision === 0) || !studentId) {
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
  }, [hasPhoto, onUrlChange, revision, schoolId, studentId]);

  async function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !editable) return;

    if (!ALLOWED.has(file.type)) {
      notify.error(t("photoBadType"));
      return;
    }
    if (file.size > MAX_BYTES) {
      notify.error(t("photoTooLarge"));
      return;
    }

    setBusy(true);
    onBusyChange?.(true);
    try {
      const updated = await uploadStudentSchoolPhoto(studentId, file, schoolId);
      setRevision((n) => n + 1);
      onUploaded?.(updated);
      notify.success(t("photoSaved"));
    } catch (error) {
      if (error instanceof ApiError) {
        notify.error(error.message);
      } else {
        notify.error(tAuth("networkError"));
      }
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  const face = url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className="size-full object-cover" />
  ) : size === "card" ? (
    <span className="flex flex-col items-center gap-1 text-[var(--ios-secondary-label)]">
      <Camera className="size-6 stroke-[1.5]" aria-hidden />
      <span className="text-[10px] font-medium">{initials(name)}</span>
    </span>
  ) : (
    initials(name)
  );

  const shellClass = cn(
    "flex shrink-0 items-center justify-center overflow-hidden font-semibold tracking-[-0.02em]",
    sizeBox[size],
    // Fiche élève (`card`) : fond neutre (pas de wash bleu). Listes : soft info inchangé.
    size === "card"
      ? active
        ? "bg-[var(--ios-fill)] text-[var(--ios-secondary-label)] ring-1 ring-[var(--ios-separator)]/60"
        : "bg-[var(--ios-fill-tertiary)] text-[var(--ios-tertiary-label)] ring-1 ring-[var(--ios-separator)]/40"
      : active
        ? "bg-[var(--ios-info-soft)] text-[var(--ios-blue)] ring-1 ring-[color-mix(in_srgb,var(--ios-blue)_16%,transparent)]"
        : "bg-[var(--ios-fill)] text-[var(--ios-secondary-label)]",
  );

  const fileInput = editable ? (
    <input
      ref={inputRef}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      className="sr-only"
      onChange={(e) => void onFileChange(e)}
    />
  ) : null;

  if (!editable) {
    return (
      <span className={cn(shellClass, className)} aria-hidden>
        {face}
      </span>
    );
  }

  return (
    <div className={cn("relative inline-flex", className)}>
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className={cn(
          shellClass,
          "pressable cursor-pointer focus-visible:shadow-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-60",
        )}
        aria-label={hasPhoto || url ? t("photoChange") : t("photoAdd")}
      >
        {face}
      </button>
      <span
        className={cn(
          "pointer-events-none absolute z-[1] flex items-center justify-center rounded-full bg-[var(--ios-warning)] text-white shadow-[var(--ios-shadow-md)] ring-2 ring-[var(--ios-card)]",
          size === "card" ? "-bottom-1 -right-1 size-8" : "-bottom-0.5 -right-0.5 size-7",
          size === "sm" || size === "md" ? "size-5 ring-1" : null,
        )}
        aria-hidden
      >
        <Camera
          className={cn(
            "stroke-[1.75]",
            size === "sm" || size === "md" ? "size-2.5" : "size-3.5",
            size === "card" ? "size-4" : null,
          )}
        />
      </span>
      {fileInput}
    </div>
  );
});
