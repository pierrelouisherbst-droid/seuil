/** Immobilier ou placement : même apport et même effort mensuel, placés à un rendement choisi. */
import type { ProjectionLocative } from "./locatif";

export interface EntreePlacement {
  capitalInitial: number;
  versementMensuel: number;
  rendementAnnuel: number;
  mois: number;
}

/** Taux mensuel équivalent : (1 + rendement annuel)^(1/12) − 1. */
export const tauxMensuelEquivalent = (rendementAnnuel: number): number => (1 + rendementAnnuel) ** (1 / 12) - 1;

/** Capitalisation mensuelle, versements en fin de mois. */
export function valeurPlacement(e: EntreePlacement): number {
  const r = tauxMensuelEquivalent(e.rendementAnnuel);
  let v = e.capitalInitial;
  for (let m = 0; m < e.mois; m++) v = v * (1 + r) + e.versementMensuel;
  return v;
}

export interface ResultatComparatif {
  placement: number;
  /** Valeur du bien − capital restant dû − travaux, à l'horizon. */
  valeurNetteBien: number;
  /** placement − valeur nette : > 0 si le placement fait mieux. */
  ecart: number;
}

/**
 * Le placement reçoit l'apport au départ, puis chaque mois l'effort mensuel du bien
 * (année par année : il baisse si le crédit se termine avant l'horizon).
 */
export function comparatifPlacement(
  projection: ProjectionLocative,
  e: { rendementAnnuel: number; horizonAns: number },
): ResultatComparatif {
  const r = tauxMensuelEquivalent(e.rendementAnnuel);
  const apport = projection.annees[0].valeurNette - projection.annees[0].gainNet;
  let placement = apport;
  for (let annee = 1; annee <= e.horizonAns; annee++) {
    const versement = projection.effortAnnee(annee) / 12;
    for (let m = 0; m < 12; m++) placement = placement * (1 + r) + versement;
  }
  const ligne = projection.annees.find((a) => a.annee === e.horizonAns);
  if (!ligne) throw new RangeError(`Horizon ${e.horizonAns} ans hors de la projection.`);
  return { placement, valeurNetteBien: ligne.valeurNette, ecart: placement - ligne.valeurNette };
}
