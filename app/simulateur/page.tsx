import type { Metadata } from "next";
import { metaPage } from "@/lib/site";
import { Suspense } from "react";
import { Chargement } from "@/components/etat";
import Simulateur from "./Simulateur";

export const metadata: Metadata = metaPage("/simulateur/", "Seuil · Simulateur", "Tes revenus, ton apport, la durée : ce que tu peux emprunter et le prix du bien que tu peux acheter.");

export default function Page() {
  return (
    <Suspense fallback={<Chargement />}>
      <Simulateur />
    </Suspense>
  );
}
