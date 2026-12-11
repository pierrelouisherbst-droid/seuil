/** Capacité d'emprunt, mensualités, capital restant dû, taux et durée max. */
import { baremes, type Profil, type Baremes } from "./baremes";

export interface Pret {
  capital: number;
  /** Taux nominal annuel hors assurance (0,039 = 3,90 %). */
  tauxAnnuel: number;
  dureeAns: number;
}

export interface EntreeCapacite {
  /** Revenus nets mensuels du foyer (à deux : la somme des deux). */
  revenusNetsMensuels: number;
  /** Mensualités des crédits déjà en cours. */
  creditsEnCours: number;
  tauxAnnuel: number;
  dureeAns: number;
  tauxAssuranceAnnuel: number;
  tauxEndettementMax: number;
  /** Durée max autorisée pour ce projet (25 ans par défaut, 27 dans les cas prévus). */
  dureeMaxAns?: number;
}

export interface ResultatCapacite {
  /** Mensualité max, assurance comprise. */
  mensualiteMax: number;
  /** Capital empruntable. */
  capital: number;
  mensualiteHorsAssurance: number;
  assuranceMensuelle: number;
}

/** Coefficient d'annuité r / (1 − (1 + r)^−n) ; vaut 1/n à taux nul. */
export function coefficientAnnuite(tauxAnnuel: number, dureeAns: number): number {
  const r = tauxAnnuel / 12;
  const n = dureeAns * 12;
  if (n <= 0) throw new RangeError("La durée doit être positive.");
  return r === 0 ? 1 / n : r / (1 - (1 + r) ** -n);
}

/** Mensualité hors assurance d'un prêt amortissable classique. */
export function mensualiteHorsAssurance(pret: Pret): number {
  return pret.capital * coefficientAnnuite(pret.tauxAnnuel, pret.dureeAns);
}

/** Assurance mensuelle, calculée sur le capital initial. */
export function assuranceMensuelle(capital: number, tauxAssuranceAnnuel: number): number {
  return (capital * tauxAssuranceAnnuel) / 12;
}

/** Mensualité max = revenus × taux d'endettement − crédits en cours (jamais négative). */
export function mensualiteMax(revenusNetsMensuels: number, creditsEnCours: number, tauxEndettementMax: number): number {
  return Math.max(0, revenusNetsMensuels * tauxEndettementMax - creditsEnCours);
}

/** Ce que tu peux emprunter : capital = mensualité_max / k. */
export function capaciteEmprunt(e: EntreeCapacite): ResultatCapacite {
  const dureeMax = e.dureeMaxAns ?? baremes.dureeMaxDerogatoireAns;
  if (e.dureeAns > dureeMax) {
    throw new RangeError(`Durée de ${e.dureeAns} ans au-delà du maximum autorisé (${dureeMax} ans).`);
  }
  const mMax = mensualiteMax(e.revenusNetsMensuels, e.creditsEnCours, e.tauxEndettementMax);
  const coefCredit = coefficientAnnuite(e.tauxAnnuel, e.dureeAns);
  const k = coefCredit + e.tauxAssuranceAnnuel / 12;
  const capital = mMax / k;
  return {
    mensualiteMax: mMax,
    capital,
    mensualiteHorsAssurance: capital * coefCredit,
    assuranceMensuelle: assuranceMensuelle(capital, e.tauxAssuranceAnnuel),
  };
}

/**
 * Capital restant dû après `mois` mois :
 * C(1+r)^m − M × ((1+r)^m − 1) / r. Vaut 0 une fois le prêt remboursé.
 */
export function capitalRestantDu(pret: Pret, mois: number): number {
  const n = pret.dureeAns * 12;
  if (mois <= 0) return pret.capital;
  if (mois >= n) return 0;
  const r = pret.tauxAnnuel / 12;
  const M = mensualiteHorsAssurance(pret);
  if (r === 0) return pret.capital - M * mois;
  const f = (1 + r) ** mois;
  return pret.capital * f - (M * (f - 1)) / r;
}

/**
 * Taux selon le profil et la durée. Une durée hors grille prend la tranche
 * supérieure la plus proche (18 ans → 20 ans) ; au-delà de la grille, la plus longue.
 */
export function tauxPourProfil(profil: Profil, dureeAns: number, b: Pick<Baremes, "grilleTaux"> = baremes): number {
  const grille = b.grilleTaux[profil];
  const durees = Object.keys(grille).map(Number).sort((a, c) => a - c);
  const tranche = durees.find((d) => d >= dureeAns) ?? durees[durees.length - 1];
  return grille[tranche];
}

export interface ProjetDuree {
  type: "ancien" | "neuf" | "construction";
  /** Part des travaux dans le coût total (0,10 = 10 %). */
  partTravaux?: number;
}

/** 25 ans, ou 27 ans pour le neuf, la construction ou des travaux ≥ 10 % (avec différé). */
export function dureeMaxAutorisee(
  projet: ProjetDuree,
  b: Pick<Baremes, "dureeMaxAns" | "dureeMaxDerogatoireAns" | "seuilTravauxDerogatoire"> = baremes,
): number {
  const derogatoire =
    projet.type === "neuf" ||
    projet.type === "construction" ||
    (projet.partTravaux ?? 0) >= b.seuilTravauxDerogatoire;
  return derogatoire ? b.dureeMaxDerogatoireAns : b.dureeMaxAns;
}

/** Coût total du crédit sur toute sa durée : intérêts + assurance (mensualités payées − capital). */
export function coutTotalCredit(pret: Pret & { tauxAssuranceAnnuel: number }): number {
  const mensualite = mensualiteHorsAssurance(pret) + assuranceMensuelle(pret.capital, pret.tauxAssuranceAnnuel);
  return mensualite * pret.dureeAns * 12 - pret.capital;
}
