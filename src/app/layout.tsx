import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "API LuzaIA",
  robots: { index: false, follow: false },
};

/**
 * Este projeto serve só a API (`/api/v1`); as telas ficam no FRONTEND-LUZA.
 * O Next.js exige um layout raiz mesmo sem páginas: ele só envolve a página 404.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
