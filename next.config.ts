import type { NextConfig } from "next";

/**
 * Cabeçalhos de segurança estáticos aplicados a todas as respostas.
 * A Content-Security-Policy é dinâmica (nonce por requisição) e é definida em `src/proxy.ts`.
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
    // Em desenvolvimento o Next registra os argumentos de cada Server Function no terminal,
    // o que exporia senhas e tokens enviados por formulários. Desativado de propósito.
    serverFunctions: false,
  },
  // Módulo nativo: deve ser carregado pelo Node.js, não empacotado.
  serverExternalPackages: ["@node-rs/argon2"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
