import type { Metadata } from "next";
import { Suspense } from "react";
import { Chargement } from "@/components/etat";
import Apport from "./Apport";

export const metadata: Metadata = { title: "Seuil · Je prépare mon apport" };

export default function Page() {
  return (
    <Suspense fallback={<Chargement />}>
      <Apport />
    </Suspense>
  );
}
