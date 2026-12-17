import { LogOut } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/features/auth/actions";

/** Área do primeiro acesso: sem barra lateral, só a marca e o botão de sair. */
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-ground">
      <header className="flex items-center justify-between border-b border-line bg-panel px-5 py-3">
        <Logo />
        <form action={logoutAction}>
          <Button type="submit" variant="ghost" size="sm">
            <LogOut /> Sair
          </Button>
        </form>
      </header>
      <main className="mx-auto w-full max-w-2xl px-5 py-8">{children}</main>
    </div>
  );
}
