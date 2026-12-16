import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Toaster } from "@/components/feedback/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getCurrentUser } from "@/core/auth/current-user";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "LuzIA", template: "%s · LuzIA" },
  description: "Plataforma de gestão da LuzIA — CRM, operação e integração de agentes de IA.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#EDF0F4" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1520" },
  ],
};

/**
 * O layout raiz lê a sessão para aplicar tema e densidade salvos do usuário
 * já no HTML do servidor (sem "piscar" de tema). Isso também torna todas as
 * páginas dinâmicas, requisito do nonce da Content-Security-Policy.
 */
export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  const theme = user?.preferences.theme.toLowerCase() ?? "system";
  const density = user?.preferences.density.toLowerCase() ?? "comfortable";

  return (
    <html
      lang="pt-BR"
      data-theme={theme}
      data-density={density}
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <body>
        <TooltipProvider delayDuration={350} skipDelayDuration={150}>
          {children}
        </TooltipProvider>
        <Toaster />
      </body>
    </html>
  );
}
