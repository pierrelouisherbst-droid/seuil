/**
 * Passe de l'état saisi aux résultats du moteur. Fonction pure, partagée par
 * le simulateur, le résultat et les projections : un seul endroit où l'on calcule.
 */
import {
  assuranceMensuelle,
  baremes,
  mensualiteHorsAssurance,
  capaciteEmprunt,
  coutTotalCredit,
  prixBienPossible,
  tauxPourProfil,
  verifierUsure,
  type ProjetLocatif,
} from "@/lib/calcul";
import { arrondirPrix } from "@/lib/calcul";
import type { EtatSimulation } from "./etat";

export function simuler(e: EtatSimulation) {
  const tauxAnnuel = tauxPourProfil(e.profil, e.duree);
  const credit = capaciteEmprunt({
    revenusNetsMensuels: e.revenus + (e.duo ? e.revenus2 : 0),
    creditsEnCours: e.credits,
    tauxAnnuel,
    dureeAns: e.duree,
    tauxAssuranceAnnuel: baremes.tauxAssuranceAnnuel,
    tauxEndettementMax: baremes.tauxEndettementMax,
  });
  const pret = { capital: credit.capital, tauxAnnuel, dureeAns: e.duree, tauxAssuranceAnnuel: baremes.tauxAssuranceAnnuel };
  const prix = prixBienPossible({
    capital: credit.capital,
    apport: e.apport,
    tauxGarantie: baremes.tauxGarantie,
    fraisNotaire: baremes.fraisNotaire[e.bien],
  });
  const mensualite = credit.mensualiteHorsAssurance + credit.assuranceMensuelle;
  const usure = verifierUsure({
    capital: credit.capital,
    mensualite,
    mois: e.duree * 12,
    fraisInitiaux: prix.garantie,
    dureeAns: e.duree,
  });
  return {
    tauxAnnuel,
    credit,
    pret,
    prix,
    mensualite,
    coutCredit: coutTotalCredit(pret),
    usure,
    rienAEmprunter: credit.mensualiteMax === 0,
  };
}

/**
 * Financer un bien à un prix donné (celui d'une annonce) : le prêt couvre ce que l'apport ne couvre pas,
 * frais de notaire et garantie compris. Inverse de prixBienPossible :
 * prix × (1 + notaire) = capital + apport − garantie, avec garantie = taux × capital.
 */
export function financerPrix(e: EtatSimulation, s: ReturnType<typeof simuler>, prix: number) {
  const notaire = baremes.fraisNotaire[e.bien];
  const capital = Math.max(0, (prix * (1 + notaire) - e.apport) / (1 - baremes.tauxGarantie));
  const pret = { ...s.pret, capital };
  const mensualite = mensualiteHorsAssurance(pret) + assuranceMensuelle(capital, baremes.tauxAssuranceAnnuel);
  return {
    capital,
    pret,
    mensualite,
    fraisNotaire: prix * notaire,
    garantie: capital * baremes.tauxGarantie,
    /** Mensualité au-delà de ce que la règle d'endettement permet. */
    depasse: mensualite > s.credit.mensualiteMax + 1e-9,
  };
}

/**
 * Le bien locatif simulé : celui de l'annonce s'il y en a une, sinon au prix possible affiché (arrondi à 1 000 €, comme dans
 * cas-de-test.md où le bien de 155 000 € est financé comme la première ligne).
 */
export function projetLocatif(e: EtatSimulation, s: ReturnType<typeof simuler>): ProjetLocatif {
  if (e.prixAnnonce > 0) {
    // Le bien d'une annonce : son prix, et le prêt qu'il faut pour l'acheter.
    return {
      prix: e.prixAnnonce,
      fraisNotaire: baremes.fraisNotaire[e.bien],
      apport: e.apport,
      loyerMensuel: e.loyer,
      charges: { taxeFonciere: e.taxeFonciere, copropriete: e.copropriete, assurancePno: e.assurancePno },
      credit: financerPrix(e, s, e.prixAnnonce).pret,
    };
  }
  return {
    prix: arrondirPrix(s.prix.prix),
    fraisNotaire: baremes.fraisNotaire[e.bien],
    apport: e.apport,
    loyerMensuel: e.loyer,
    charges: { taxeFonciere: e.taxeFonciere, copropriete: e.copropriete, assurancePno: e.assurancePno },
    credit: s.pret,
  };
}
