import { Mars, MousePointerBan, Venus } from "lucide-react";
import type { StaffResponse } from "@/lib/api/staff";
import { cn } from "@/lib/utils/cn";

type StaffSexMarkProps = {
  sex: StaffResponse["sex"];
  /** Libellé Masculin / Féminin ; ignoré si sexe non défini. */
  label?: string;
  /** Libellé accessibilité / title quand le sexe est absent. */
  undefinedLabel?: string;
  className?: string;
};

/**
 * Icône ♂ / ♀ + libellé si défini ;
 * sinon icône « curseur interdit » (non cliquable / non renseigné).
 */
export function StaffSexMark({
  sex,
  label,
  undefinedLabel = "—",
  className,
}: StaffSexMarkProps) {
  if (!sex) {
    return (
      <span
        className={cn(
          "inline-flex cursor-not-allowed items-center gap-1.5 text-[12px] font-semibold text-[var(--ios-tertiary-label)]",
          className,
        )}
        title={undefinedLabel}
        aria-label={undefinedLabel}
      >
        <MousePointerBan className="size-3.5 shrink-0 stroke-[2.25]" aria-hidden />
        <span>{undefinedLabel}</span>
      </span>
    );
  }

  const male = sex === "MALE";
  const Icon = male ? Mars : Venus;
  const text = label ?? sex;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[12px] font-semibold",
        male ? "text-[var(--ios-blue)]" : "text-[color-mix(in_srgb,#d946ef_88%,var(--ios-label))]",
        className,
      )}
      title={text}
    >
      <Icon className="size-3.5 shrink-0 stroke-[2.25]" aria-hidden />
      <span>{text}</span>
    </span>
  );
}
