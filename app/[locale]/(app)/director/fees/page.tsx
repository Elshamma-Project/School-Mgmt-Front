import { Suspense } from "react";
import { FeesHubView } from "@/components/fees/fees-hub-view";
import { PageSkeleton } from "@/components/ui/page-skeleton";

export const instant = false;

/** Hub Scolarité (Direction) : barèmes + politique rappels / pénalités / exclusion. */
export default function DirectorFeesPage() {
  return (
    <Suspense
      fallback={
        <div className="px-1 py-2">
          <PageSkeleton variant="home" />
        </div>
      }
    >
      <FeesHubView />
    </Suspense>
  );
}
