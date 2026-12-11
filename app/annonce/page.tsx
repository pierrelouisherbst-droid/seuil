import type { Metadata } from "next";
import { Suspense } from "react";
import { Chargement } from "@/components/etat";
import AnalyseAnnonce from "./AnalyseAnnonce";

export const metadata: Metadata = { title: "Seuil · Analyse d'annonce" };

export default function Page() {
  return (
    <Suspense fallback={<Chargement />}>
      <AnalyseAnnonce />
    </Suspense>
  );
}
