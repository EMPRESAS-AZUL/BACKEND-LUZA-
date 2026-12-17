import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { requireUser } from "@/core/auth/current-user";
import { can } from "@/core/permissions/access";
import { OnboardingWizard } from "@/features/onboarding/components/onboarding-wizard";
import { getOnboardingState } from "@/features/onboarding/service";
import { PasswordForm } from "@/features/team/components/password-form";

export const metadata: Metadata = { title: "Boas-vindas" };

/**
 * Primeiro acesso. 1) troca da senha provisória; 2) nas empresas clientes, o quiz
 * que alimenta a base de conhecimento. Só acontece uma vez: depois, vai direto ao painel.
 */
export default async function WelcomePage() {
  const user = await requireUser();
  const isCustomer = user.organization.kind === "CUSTOMER";
  const companyName = user.organization.tradeName ?? user.organization.name;

  if (user.mustChangePassword) {
    return (
      <>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Olá, {user.name.split(" ")[0]}! Vamos começar.</h1>
        <p className="mt-1 text-sm text-ink-2">
          Primeiro, troque a senha provisória que você recebeu por uma só sua.
          {isCustomer ? " Depois, algumas perguntas rápidas sobre a sua empresa para configurar as agentes." : ""}
        </p>
        <Card className="mt-6">
          <CardContent>
            <PasswordForm mode="own" redirectTo="/boas-vindas" />
          </CardContent>
        </Card>
      </>
    );
  }

  if (!isCustomer || user.organization.onboardingCompletedAt) redirect("/");

  if (!can(user, "onboarding:complete")) {
    return (
      <>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Quase lá</h1>
        <p className="mt-2 text-sm text-ink-2">
          O gestor da {companyName} ainda está concluindo a configuração inicial da plataforma. Assim que ele terminar, seu acesso
          ao painel é liberado automaticamente.
        </p>
      </>
    );
  }

  const state = await getOnboardingState(user);
  return <OnboardingWizard companyName={companyName} initialAnswers={state.answers} initialStep={state.currentStep} />;
}
