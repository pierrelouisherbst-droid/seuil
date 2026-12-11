import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { PiedDePage } from "@/components/PiedDePage";
import { APERCU_LIEN, DESCRIPTION_SITE, URL_SITE } from "@/lib/site";
import "./globals.css";

// Polices embarquées au build : aucun appel à Google pendant la navigation.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const spaceGrotesk = Space_Grotesk({ variable: "--font-space-grotesk", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(URL_SITE),
  title: "Seuil · Combien tu peux vraiment acheter",
  description: DESCRIPTION_SITE,
  openGraph: APERCU_LIEN,
  twitter: { card: "summary_large_image", images: ["/og.png"] },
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
