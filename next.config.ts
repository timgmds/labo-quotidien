import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Toute l'app lit une base SQLite locale à chaque requête : on reste sur le
  // modèle de rendu dynamique classique plutôt que sur les Cache Components.
  serverExternalPackages: ["better-sqlite3"],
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
