/**
 * cas-de-test.md a été calculé avec une assurance à 0,30 % par an. Depuis décembre 2026, Seuil retient
 * 0,15 % par défaut. Les tests qui comparent l'état par défaut à cas-de-test.md remettent donc 0,30 %
 * le temps de leur exécution.
 */
import { baremes } from "@/lib/calcul";

export const ASSURANCE_CAS_DE_TEST = 0.003;

export function avecAssuranceCasDeTest(): () => void {
  const avant = baremes.tauxAssuranceAnnuel;
  (baremes as { tauxAssuranceAnnuel: number }).tauxAssuranceAnnuel = ASSURANCE_CAS_DE_TEST;
  return () => {
    (baremes as { tauxAssuranceAnnuel: number }).tauxAssuranceAnnuel = avant;
  };
}
