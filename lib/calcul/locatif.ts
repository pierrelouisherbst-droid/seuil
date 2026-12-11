/** Projection locative avant impôts : rendements, effort, gain net année par année. */
import type { Scenario } from "./baremes";
import { assuranceMensuelle, capitalRestantDu, mensualiteHorsAssurance, type Pret } from "./credit";

export interface ChargesAnnuelles {
  taxeFonciere: number;
  copropriete: number;
  /** Assurance propriétaire non occupant. */
  assurancePno: number;
  autres?: number;
}

export interface ProjetLocatif {
  prix: number;
  /** Frais de notaire en part du prix. */
  fraisNotaire: number;
  apport: number;
  loyerMensuel: number;
  charges: ChargesAnnuelles;
  credit: Pret & { tauxAssuranceAnnuel: number };
}

export interface Travaux {
  /** Année où les travaux sont payés (1 = première année). */
  annee: number;
  montant: number;
}

export interface OptionsProjection {
  travaux?: Travaux[];
  /** Baisse de la valeur du bien par rapport au prix d'achat (0,10 = −10 %). */
  decoteValeur?: number;
  /** Dernière année projetée (10 par défaut). */
  horizonAns?: number;
}

export interface AnneeProjection {
  annee: number;
  valeur: number;
  capitalRestantDu: number;
  effortCumule: number;
  travauxCumules: number;
  /** Valeur − capital restant dû − travaux cumulés. */
  valeurNette: number;
  gainNet: number;
}

export interface ProjectionLocative {
  scenario: Scenario;
  mensualite: number;
  chargesAnnuelles: number;
  rendementBrut: number;
  rendementNet: number;
  /** Effort annuel tant que le crédit court (≥ 0 : tu remets de l'argent ; < 0 : le bien t'en rapporte). */
  effortAnnuel: number;
  /** Effort de l'année `annee` (1 = première année), qui baisse une fois le crédit remboursé. */
  effortAnnee: (annee: number) => number;
  gainNet: (annee: number) => number;
  annees: AnneeProjection[];
  options: OptionsProjection;
}

export const totalCharges = (c: ChargesAnnuelles): number =>
  c.taxeFonciere + c.copropriete + c.assurancePno + (c.autres ?? 0);

/** loyer × 12 / prix */
export function rendementBrut(loyerMensuel: number, prix: number): number {
  return (loyerMensuel * 12) / prix;
}

/** (loyer × (12 − vacance) − charges) / (prix × (1 + frais_notaire)) */
export function rendementNet(e: {
  loyerMensuel: number;
  moisVacance: number;
  chargesAnnuelles: number;
  prix: number;
  fraisNotaire: number;
}): number {
  return (e.loyerMensuel * (12 - e.moisVacance) - e.chargesAnnuelles) / (e.prix * (1 + e.fraisNotaire));
}

/** mensualité × 12 + charges − loyer × (12 − vacance) */
export function effortAnnuel(e: {
  mensualite: number;
  chargesAnnuelles: number;
  loyerMensuel: number;
  moisVacance: number;
}): number {
  return e.mensualite * 12 + e.chargesAnnuelles - e.loyerMensuel * (12 - e.moisVacance);
}

export function projectionLocative(
  projet: ProjetLocatif,
  scenario: Scenario,
  options: OptionsProjection = {},
): ProjectionLocative {
  const horizon = options.horizonAns ?? 10;
  const travaux = options.travaux ?? [];
  const decote = options.decoteValeur ?? 0;
  const vacance = Math.min(12, Math.max(0, scenario.moisVacance));

  const { credit } = projet;
  const mensualite = mensualiteHorsAssurance(credit) + assuranceMensuelle(credit.capital, credit.tauxAssuranceAnnuel);
  const charges = totalCharges(projet.charges);
  const loyersAnnuels = projet.loyerMensuel * (12 - vacance);
  const moisCredit = credit.dureeAns * 12;

  const effortAnnee = (annee: number): number => {
    const moisPayes = Math.min(12, Math.max(0, moisCredit - 12 * (annee - 1)));
    return mensualite * moisPayes + charges - loyersAnnuels;
  };

  const ligne = (annee: number): AnneeProjection => {
    const valeur = projet.prix * (1 - decote) * (1 + scenario.croissancePrixAnnuelle) ** annee;
    const crd = capitalRestantDu(credit, annee * 12);
    let effortCumule = 0;
    for (let i = 1; i <= annee; i++) effortCumule += effortAnnee(i);
    const travauxCumules = travaux.filter((t) => t.annee <= annee).reduce((s, t) => s + t.montant, 0);
    const valeurNette = valeur - crd - travauxCumules;
    return {
      annee,
      valeur,
      capitalRestantDu: crd,
      effortCumule,
      travauxCumules,
      valeurNette,
      gainNet: valeurNette - projet.apport - effortCumule,
    };
  };

  return {
    scenario,
    mensualite,
    chargesAnnuelles: charges,
    rendementBrut: rendementBrut(projet.loyerMensuel, projet.prix),
    rendementNet: rendementNet({
      loyerMensuel: projet.loyerMensuel,
      moisVacance: vacance,
      chargesAnnuelles: charges,
      prix: projet.prix,
      fraisNotaire: projet.fraisNotaire,
    }),
    effortAnnuel: effortAnnuel({ mensualite, chargesAnnuelles: charges, loyerMensuel: projet.loyerMensuel, moisVacance: vacance }),
    effortAnnee,
    gainNet: (annee) => ligne(annee).gainNet,
    annees: Array.from({ length: horizon + 1 }, (_, a) => ligne(a)),
    options,
  };
}
