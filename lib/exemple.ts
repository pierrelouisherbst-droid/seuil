/**
 * Profil d'exemple affiché sur l'accueil (première ligne de cas-de-test.md).
 * Ce sont des entrées de démonstration, pas des chiffres réglementaires :
 * tous les résultats sont calculés par le moteur à partir de data/baremes.json.
 */
import { baremes, capaciteEmprunt, prixBienPossible, tauxPourProfil } from "@/lib/calcul";

export const PROFIL_EXEMPLE = {
  revenusNetsMensuels: 2400,
  creditsEnCours: 0,
  apport: 15_000,
  dureeAns: 25,
  profil: "moyen",
  typeBien: "ancien",
} as const;

export function calculerExemple() {
  const p = PROFIL_EXEMPLE;
  const tauxAnnuel = tauxPourProfil(p.profil, p.dureeAns);
  const credit = capaciteEmprunt({
    revenusNetsMensuels: p.revenusNetsMensuels,
    creditsEnCours: p.creditsEnCours,
    tauxAnnuel,
    dureeAns: p.dureeAns,
    tauxAssuranceAnnuel: baremes.tauxAssuranceAnnuel,
    tauxEndettementMax: baremes.tauxEndettementMax,
    dureeMaxAns: baremes.dureeMaxAns,
  });
  const prix = prixBienPossible({
    capital: credit.capital,
    apport: p.apport,
    tauxGarantie: baremes.tauxGarantie,
    fraisNotaire: baremes.fraisNotaire[p.typeBien],
  });
  return { ...p, tauxAnnuel, credit, prix };
}
