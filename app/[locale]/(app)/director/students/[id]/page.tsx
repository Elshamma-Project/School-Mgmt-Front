import { notFound } from "next/navigation";
import { StudentDetailView } from "@/components/students/student-detail-view";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function DirectorStudentDetailPage({ params }: PageProps) {
  const { id } = await params;
  if (!id?.trim()) notFound();
  return <StudentDetailView id={id} />;
}
