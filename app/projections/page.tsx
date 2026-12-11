import type { Metadata } from "next";
import { metaPage } from "@/lib/site";
import { Suspense } from "react";
import { Chargement } from "@/components/etat";
import Projections from "./Projections";

export const metadata: Metadata = metaPage("/projections/", "Seuil · Projections et stress tests", "Ce que ton achat te coûte et te rapporte sur 1, 5 et 10 ans, et ce qui se passe si tout va mal.");

export default function Page() {
  return (
    <Suspense fallback={<Chargement />}>
      <Projections />
    </Suspense>
  );
}
