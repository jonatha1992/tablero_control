import type { NextConfig } from "next";

const isDevelopment = process.env.NODE_ENV === "development";
const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "gestordetrabajo.firebaseapp.com";
const emulator = process.env.NEXT_PUBLIC_USE_EMULATOR === "true" ? " http://localhost:9099" : "";

const contentSecurityPolicy = [
  "default-src 'self'",
  // Next hidrata con scripts en línea; Firebase carga el ingreso con Google y las notificaciones desde Google.
  `script-src 'self' 'unsafe-inline' https://apis.google.com https://www.gstatic.com https://static.cloudflareinsights.com${isDevelopment ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https://*.googleapis.com https://www.gstatic.com https://cloudflareinsights.com${emulator}`,
  `frame-src 'self' https://${authDomain} https://accounts.google.com${emulator}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_BUILD_ENV: process.env.NODE_ENV ?? "development",
  },
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["@prisma/client", ".prisma/client"],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            // Permite que el popup de Google OAuth se cierre correctamente.
            // Next.js 15+ agrega same-origin por defecto, lo que bloquea
            // window.close() desde popups de autenticación de terceros.
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin-allow-popups",
          },
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
