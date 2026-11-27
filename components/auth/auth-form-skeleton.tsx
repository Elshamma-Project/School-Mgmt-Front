import { Skeleton } from "@/components/ui/skeleton";

/** Skeleton de la carte auth (login ↔ forgot-password). */
export function AuthFormSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-live="polite">
      <Skeleton className="h-5 w-[46%]" />
      <div className="space-y-2">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-[90%]" />
        <Skeleton className="h-3 w-[72%]" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-2.5 w-14" />
        <Skeleton className="h-[var(--control-height-lg)] w-full rounded-[var(--radius-md)]" />
      </div>
      <Skeleton className="h-[var(--control-height-lg)] w-full rounded-[var(--radius-md)]" />
      <Skeleton className="mx-auto h-3 w-32" />
    </div>
  );
}
