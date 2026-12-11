import type { Metadata } from "next";
import { metaPage } from "@/lib/site";
import { Suspense } from "react";
import { Chargement } from "@/components/etat";
import AnalyseAnnonce from "./AnalyseAnnonce";

export const metadata: Metadata = metaPage("/annonce/", "Seuil · Analyse d'annonce", "Colle le texte d'une annonce : prix comparé au marché, coût mensuel réel et rentabilité. Tout reste dans ton navigateur.");

export default function Page() {
  return (
    <Suspense fallback={<Chargement />}>
      <AnalyseAnnonce />
    </Suspense>
  );
}
