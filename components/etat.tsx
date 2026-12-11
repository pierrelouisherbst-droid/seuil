"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { decoderEtat, encoderEtat, type EtatSimulation } from "@/lib/partage/etat";

/**
 * L'état de la simulation vit dans l'adresse : on le lit au chargement, puis
 * chaque changement réécrit l'adresse (sans recharger la page). Rien n'est stocké ailleurs.
 * À utiliser sous un <Suspense> (exigence de Next pour un site statique).
 */
export function useEtatSimulation() {
  const params = useSearchParams();
  const [etat, setEtat] = useState<EtatSimulation>(() => decoderEtat(params));

  useEffect(() => {
    const q = encoderEtat(etat);
    if (window.location.search !== q) window.history.replaceState(null, "", window.location.pathname + q);
  }, [etat]);

  const maj = useCallback((patch: Partial<EtatSimulation>) => setEtat((e) => ({ ...e, ...patch })), []);
  return { etat, maj, requete: encoderEtat(etat) };
}

/** Affiché dans le HTML statique, le temps que le navigateur lise l'adresse. */
export function Chargement() {
  return <p className="px-5 pt-24 text-center text-muted">Calcul en cours…</p>;
}
