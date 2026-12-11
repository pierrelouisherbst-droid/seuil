import type { Metadata } from "next";
import { Suspense } from "react";
import { Chargement } from "@/components/etat";
import Projections from "./Projections";

export const metadata: Metadata = { title: "Seuil · Projections et stress tests" };

export default function Page() {
  return (
    <Suspense fallback={<Chargement />}>
      <Projections />
    </Suspense>
  );
}
