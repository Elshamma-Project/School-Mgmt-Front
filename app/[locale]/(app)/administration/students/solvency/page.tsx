import { Suspense } from "react";
import { StudentsSolvencyView } from "@/components/students/students-solvency-view";
import { PageSkeleton } from "@/components/ui/page-skeleton";

export const instant = false;

export default function AdministrationStudentsSolvencyPage() {
  return (
    <Suspense
      fallback={
        <div className="px-1 py-2">
          <PageSkeleton variant="home" />
        </div>
      }
    >
      <StudentsSolvencyView />
    </Suspense>
  );
}
