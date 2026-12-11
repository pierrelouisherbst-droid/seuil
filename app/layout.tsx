import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { PiedDePage } from "@/components/PiedDePage";
import "./globals.css";

// Polices embarquées au build : aucun appel à Google pendant la navigation.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const spaceGrotesk = Space_Grotesk({ variable: "--font-space-grotesk", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Seuil · Combien tu peux vraiment acheter",
  description:
    "Capacité d'emprunt aux taux du jour, frais et projections sur 10 ans. Sans compte, sans inscription : rien n'est stocké.",
};

export const viewport: Viewport = { themeColor: "#0B0E13" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body className="flex min-h-dvh flex-col bg-bg text-text">
        <div className="flex-1">{children}</div>
        <PiedDePage />
      </body>
    </html>
  );
}
