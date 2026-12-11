/**
 * Acheter ou rester locataire (méthode validée à l'étape 3).
 * Chaque année on compare deux patrimoines :
 * - propriétaire : valeur du bien − capital restant dû ;
 * - locataire : l'apport placé, plus chaque mois (coût du propriétaire − loyer) placé au même rendement.
 * Les deux ont donc dépensé exactement la même somme. Avant impôts (la résidence principale
 * est exonérée de plus-value) et avant frais de revente.
 */
import { assuranceMensuelle, capitalRestantDu, mensualiteHorsAssurance, type Pret } from "./credit";
import { tauxMensuelEquivalent } from "./placement";

export interface EntreeAcheterLouer {
  prix: number;
  apport: number;
  pret: Pret & { tauxAssuranceAnnuel: number };
  /** Taxe foncière + charges de copropriété, par an. */
  chargesProprietaire: number;
  loyerActuel: number;
  hausseLoyers: number;
  croissancePrix: number;
  rendementPlacement: number;
  /** Dernière année examinée (30 par défaut). */
  horizonAns?: number;
}

export interface ResultatAcheterLouer {
  /** Première année où acheter fait mieux ; null si jamais sur l'horizon. */
  anneeBascule: number | null;
  annees: { annee: number; proprietaire: number; locataire: number }[];
}

export function acheterOuLouer(e: EntreeAcheterLouer): ResultatAcheterLouer {
  const horizon = e.horizonAns ?? 30;
  const n = e.pret.dureeAns * 12;
  const mensualite = mensualiteHorsAssurance(e.pret) + assuranceMensuelle(e.pret.capital, e.pret.tauxAssuranceAnnuel);
  const r = tauxMensuelEquivalent(e.rendementPlacement);
  let placement = e.apport;
  const annees = [{ annee: 0, proprietaire: e.prix - e.pret.capital, locataire: e.apport }];
  for (let a = 1; a <= horizon; a++) {
    const loyer = e.loyerActuel * (1 + e.hausseLoyers) ** (a - 1);
    for (let k = 1; k <= 12; k++) {
      const mois = 12 * (a - 1) + k;
      const coutProprietaire = (mois <= n ? mensualite : 0) + e.chargesProprietaire / 12;
      placement = placement * (1 + r) + (coutProprietaire - loyer);
    }
    annees.push({
      annee: a,
      proprietaire: e.prix * (1 + e.croissancePrix) ** a - capitalRestantDu(e.pret, 12 * a),
      locataire: placement,
    });
  }
  const bascule = annees.find((x) => x.annee > 0 && x.proprietaire >= x.locataire);
  return { anneeBascule: bascule ? bascule.annee : null, annees };
}
