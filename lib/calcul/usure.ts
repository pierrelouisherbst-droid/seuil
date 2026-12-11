/** Taux total du crédit (TAEG) et comparaison au taux d'usure. */
import { baremes } from "./baremes";

export interface EntreeTaeg {
  capital: number;
  /** Mensualité totale : crédit + assurance. */
  mensualite: number;
  mois: number;
  /** Frais payés au départ et liés au prêt (garantie, frais de dossier…). */
  fraisInitiaux: number;
}

/**
 * TAEG actuariel : le taux mensuel i qui égalise ce que tu reçois réellement
 * (capital − frais) et la valeur actuelle de tes mensualités, puis (1 + i)^12 − 1.
 * Recherche par dichotomie : la valeur actuelle baisse quand le taux monte.
 */
export function taegActuariel(e: EntreeTaeg): number {
  const recu = e.capital - e.fraisInitiaux;
  if (recu <= 0 || e.mensualite <= 0) return 0;
  const valeurActuelle = (i: number) => (i === 0 ? e.mensualite * e.mois : (e.mensualite * (1 - (1 + i) ** -e.mois)) / i);
  if (valeurActuelle(0) <= recu) return 0;
  let bas = 0;
  let haut = 1;
  for (let k = 0; k < 200; k++) {
    const milieu = (bas + haut) / 2;
    if (valeurActuelle(milieu) > recu) bas = milieu;
    else haut = milieu;
  }
  return (1 + (bas + haut) / 2) ** 12 - 1;
}

/**
 * Seuil de l'usure applicable à la durée. Seul le seuil « 20 ans et plus » est
 * dans les barèmes : pour une durée plus courte, on renvoie null (seuil inconnu).
 */
export function seuilUsure(dureeAns: number, b: Pick<typeof baremes, "tauxUsure20AnsEtPlus"> = baremes): number | null {
  return dureeAns >= 20 ? b.tauxUsure20AnsEtPlus : null;
}

export interface ResultatUsure {
  taeg: number;
  seuil: number | null;
  /** null si le seuil de cette durée n'est pas connu. */
  depasse: boolean | null;
}

export function verifierUsure(e: EntreeTaeg & { dureeAns: number }): ResultatUsure {
  const taeg = taegActuariel(e);
  const seuil = seuilUsure(e.dureeAns);
  return { taeg, seuil, depasse: seuil === null ? null : taeg > seuil };
}
