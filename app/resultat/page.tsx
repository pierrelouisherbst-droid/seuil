import type { Metadata } from "next";
import { Suspense } from "react";
import { Chargement } from "@/components/etat";
import Resultat from "./Resultat";

export const metadata: Metadata = { title: "Seuil · Ton résultat" };

export default function Page() {
  return (
    <Suspense fallback={<Chargement />}>
      <Resultat />
    </Suspense>
  );
}
