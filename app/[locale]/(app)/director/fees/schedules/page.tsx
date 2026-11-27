import { Suspense } from "react";
import { FeesSchedulesView } from "@/components/fees/fees-schedules-view";
import { PageSkeleton } from "@/components/ui/page-skeleton";

export const instant = false;

export default function DirectorFeesSchedulesPage() {
  return (
    <Suspense
      fallback={
        <div className="px-1 py-2">
          <PageSkeleton variant="home" />
        </div>
      }
    >
      <FeesSchedulesView />
    </Suspense>
  );
}
