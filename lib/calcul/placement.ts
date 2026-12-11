/** Immobilier ou placement : même apport et même effort mensuel, placés à un rendement choisi. */
import { baremes } from "./baremes";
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

export type Enveloppe = "compte-titres" | "assurance-vie";

/**
 * Placement après impôts, à la sortie : on y verse l'apport (et le mobilier en LMNP) au départ,
 * puis chaque mois l'effort après impôts du bien. Compte-titres : flat tax sur les gains.
 * Assurance-vie de plus de 8 ans : abattement puis taux réduit, prélèvements sociaux sur tout le gain.
 */
export function placementApresImpots(
  e: {
    capitalInitial: number;
    /** Effort de chaque année (1 = première), versé par douzièmes. */
    effortAnnee: (annee: number) => number;
    rendementAnnuel: number;
    horizonAns: number;
    enveloppe: Enveloppe;
    couple: boolean;
  },
  f: typeof baremes.fiscalite = baremes.fiscalite,
): { brut: number; verse: number; impot: number; net: number } {
  const r = tauxMensuelEquivalent(e.rendementAnnuel);
  let v = e.capitalInitial;
  let verse = e.capitalInitial;
  for (let a = 1; a <= e.horizonAns; a++) {
    const m = e.effortAnnee(a) / 12;
    for (let k = 0; k < 12; k++) v = v * (1 + r) + m;
    verse += e.effortAnnee(a);
  }
  const gains = Math.max(0, v - verse);
  let impot: number;
  if (e.enveloppe === "compte-titres") {
    impot = gains * f.placement.pfuCompteTitres;
  } else {
    const av = f.placement.assuranceVie;
    if (e.horizonAns < av.dureeMinAns) throw new RangeError(`Assurance-vie : fiscalité calculée à partir de ${av.dureeMinAns} ans.`);
    const abattement = e.couple ? av.abattementCouple : av.abattementSeul;
    impot = Math.max(0, gains - abattement) * av.tauxIr + gains * av.ps;
  }
  return { brut: v, verse, impot, net: v - impot };
}
