import type { NextConfig } from "next";

/**
 * Cabeçalhos de segurança estáticos aplicados a todas as respostas.
 * A Content-Security-Policy da API é definida em `src/proxy.ts`.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  logging: {
    // Nunca registrar argumentos de Server Functions (exporia senhas e tokens).
    serverFunctions: false,
  },
  // Módulo nativo: deve ser carregado pelo Node.js, não empacotado.
  serverExternalPackages: ["@node-rs/argon2"],
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
