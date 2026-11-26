/** Âge en années révolues (fuseau affichage Africa/Douala). */

const DISPLAY_TZ = "Africa/Douala";

export function ageFromDateOfBirth(
  dateOfBirth: string | null | undefined,
  now: Date = new Date(),
): number | null {
  if (!dateOfBirth?.trim()) return null;
  const dob = parseIsoDate(dateOfBirth.trim());
  if (!dob) return null;

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: DISPLAY_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const y = Number(parts.find((p) => p.type === "year")?.value);
  const m = Number(parts.find((p) => p.type === "month")?.value);
  const d = Number(parts.find((p) => p.type === "day")?.value);
  if (!y || !m || !d) return null;

  let age = y - dob.year;
  if (m < dob.month || (m === dob.month && d < dob.day)) age -= 1;
  return Math.max(0, age);
}

function parseIsoDate(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!year || !month || !day) return null;
  return { year, month, day };
}

export type AgeBand = "all" | "lt10" | "10-12" | "13-15" | "16plus" | "unknown";

export function matchesAgeBand(age: number | null, band: AgeBand): boolean {
  if (band === "all") return true;
  if (age == null) return band === "unknown";
  switch (band) {
    case "lt10":
      return age < 10;
    case "10-12":
      return age >= 10 && age <= 12;
    case "13-15":
      return age >= 13 && age <= 15;
    case "16plus":
      return age >= 16;
    case "unknown":
      return false;
    default:
      return true;
  }
}
