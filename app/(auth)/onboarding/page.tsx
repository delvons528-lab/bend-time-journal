import { redirect } from "next/navigation";
import { OnboardingWizard } from "@/components/auth/onboarding-wizard";
import { requireUserId } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

export default async function OnboardingPage() {
  const userId = await requireUserId();
  const user = await prisma.user.findFirst({
    where: { id: userId },
    select: { name: true, timezone: true, baseCurrency: true, onboardingCompletedAt: true },
  });
  if (!user) redirect("/login");
  if (user.onboardingCompletedAt) redirect("/app/dashboard");
  return <OnboardingWizard name={user.name ?? "Trader"} timezone={user.timezone} baseCurrency={user.baseCurrency} />;
}
