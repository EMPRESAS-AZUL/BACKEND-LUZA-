import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo, LogoMark } from "@/components/brand/logo";
import { getCurrentUser, sanitizeNextPath } from "@/core/auth/current-user";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = sanitizeNextPath(typeof params.next === "string" ? params.next : undefined);

  if (await getCurrentUser()) redirect(next);

  return (
    <div className="grid min-h-dvh bg-ground lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden overflow-hidden bg-navy p-10 text-on-navy lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-2.5">
          <LogoMark className="size-8" />
          <span className="text-lg font-semibold tracking-tight">
            Luz<span className="text-gold-mark">IA</span>
          </span>
        </div>
        <div className="relative z-10 max-w-md">
          <p className="text-2xl leading-snug font-semibold tracking-tight">
            Gestão comercial, operação e agentes de IA em um só lugar.
          </p>
          <p className="mt-3 text-sm leading-relaxed opacity-70">
            Plataforma interna da LuzIA para acompanhar leads, clientes, oportunidades e a implantação dos agentes.
          </p>
        </div>
        <p className="text-xs opacity-50">Acesso restrito a colaboradores autorizados.</p>
        <div aria-hidden className="pointer-events-none absolute -right-24 -bottom-24 size-80 rounded-full border border-on-navy/10" />
        <div aria-hidden className="pointer-events-none absolute -right-8 -bottom-8 size-48 rounded-full border border-gold-mark/30" />
      </aside>

      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">Entrar na plataforma</h1>
          <p className="mt-1 text-sm text-ink-2">Use seu e-mail corporativo e sua senha.</p>
          <div className="mt-6 rounded-surface border border-line bg-panel p-5 shadow-surface">
            <LoginForm next={next} />
          </div>
          <p className="mt-6 text-xs leading-relaxed text-ink-3">
            Esqueceu a senha? Solicite a redefinição a um administrador da plataforma.
          </p>
        </div>
      </main>
    </div>
  );
}
