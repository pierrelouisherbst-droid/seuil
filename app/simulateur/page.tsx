import type { Metadata } from "next";
import { Suspense } from "react";
import { Chargement } from "@/components/etat";
import Simulateur from "./Simulateur";

export const metadata: Metadata = { title: "Seuil · Simulateur" };

export default function Page() {
  return (
    <Suspense fallback={<Chargement />}>
      <Simulateur />
    </Suspense>
  );
}
