import type { NextConfig } from "next";

// Site entièrement statique (Vercel Hobby) : export HTML, aucun serveur.
// cacheComponents et partialPrefetching ne sont pas compatibles avec output: 'export'.
const nextConfig: NextConfig = {
  output: "export",
  // /simulateur/ → simulateur/index.html : fonctionne sur n'importe quel hébergement statique
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
