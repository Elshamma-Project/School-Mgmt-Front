import { redirect } from "@/i18n/navigation";

export const instant = false;

/** Ancienne URL Barèmes → hub Scolarité. */
export default async function DirectorFeesSchedulesRedirect({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect({ href: "/director/fees", locale });
}
