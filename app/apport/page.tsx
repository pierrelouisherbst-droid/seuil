import type { Metadata } from "next";
import { metaPage } from "@/lib/site";
import { Suspense } from "react";
import { Chargement } from "@/components/etat";
import Apport from "./Apport";

export const metadata: Metadata = metaPage("/apport/", "Seuil · Je prépare mon apport", "Combien mettre de côté chaque mois pour ton apport, et ce que la banque regarde vraiment.");

export default function Page() {
  return (
    <Suspense fallback={<Chargement />}>
      <Apport />
    </Suspense>
  );
}
