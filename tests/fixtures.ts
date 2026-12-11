/** Financement de la première ligne de cas-de-test.md, calculé par le moteur, sans aucun arrondi. */
import { capaciteEmprunt } from "@/lib/calcul";

export const creditLigne1 = capaciteEmprunt({
  revenusNetsMensuels: 2400,
  creditsEnCours: 0,
  tauxAnnuel: 0.039,
  dureeAns: 25,
  tauxAssuranceAnnuel: 0.003,
  tauxEndettementMax: 0.35,
});

export const pretLigne1 = { capital: creditLigne1.capital, tauxAnnuel: 0.039, dureeAns: 25 };
