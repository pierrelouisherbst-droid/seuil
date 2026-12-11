/**
 * Fiscalité du locatif, année par année, et imposition à la revente.
 * Méthode validée par Pierre-Louis (étape 3) : on applique la tranche marginale (TMI)
 * de l'utilisateur aux revenus du bien, plus les prélèvements sociaux du régime.
 * Bailleur privé (loi de finances 2026) : paramètres fournis par Pierre-Louis, à vérifier ;
 * les points que les sources ne tranchent pas sont réglés de façon prudente (voir impotsBailleurPrive).
 */
import { baremes, type Scenario } from "./baremes";
import { assuranceMensuelle, capitalRestantDu, mensualiteHorsAssurance } from "./credit";
import { projectionLocative, totalCharges, type OptionsProjection, type ProjetLocatif } from "./locatif";

type Fisc = typeof baremes.fiscalite;
export type Regime = "vide" | "lmnp" | "bailleur";
/** Niveau de loyer du statut du bailleur privé. */
export type NiveauLoyer = "intermediaire" | "social" | "tres_social";
export type Option = "micro" | "reel";

export interface EntreeFiscale {
  regime: Regime;
  /** Tranche marginale d'imposition (0,11 = 11 %). */
  tmi: number;
  /** LMNP : prix du mobilier acheté au départ. */
  mobilier?: number;
  /** Bailleur privé : niveau de loyer (intermédiaire par défaut) et type de bien (ancien par défaut). */
  niveau?: NiveauLoyer;
  bien?: "neuf" | "ancien";
}

/** Montant qui se reporte sur les années suivantes, avec son année d'origine (pour l'expiration). */
interface Report {
  annee: number;
  montant: number;
}

/** Consomme des reports (les plus anciens d'abord) sur un montant positif ; renvoie ce qui a été utilisé. */
function consommerReports(reports: Report[], disponible: number): number {
  let utilise = 0;
  for (const r of reports) {
    const pris = Math.min(r.montant, disponible - utilise);
    r.montant -= pris;
    utilise += pris;
  }
  return utilise;
}
const purger = (reports: Report[], annee: number, dureeAns: number) =>
  reports.filter((r) => r.montant > 1e-9 && annee - r.annee <= dureeAns);

/** Les flux d'une année qui servent au calcul de l'impôt. */
export interface FluxAnnee {
  annee: number;
  loyers: number;
  interets: number;
  assurancePret: number;
  charges: number;
  travaux: number;
}

export function fluxFiscaux(projet: ProjetLocatif, scenario: Scenario, options: OptionsProjection, horizon: number): FluxAnnee[] {
  const { credit } = projet;
  const mensHA = mensualiteHorsAssurance(credit);
  const assMens = assuranceMensuelle(credit.capital, credit.tauxAssuranceAnnuel);
  const n = credit.dureeAns * 12;
  const vacance = Math.min(12, Math.max(0, scenario.moisVacance));
  return Array.from({ length: horizon }, (_, k) => {
    const annee = k + 1;
    const moisPayes = Math.min(12, Math.max(0, n - 12 * (annee - 1)));
    const amorti = capitalRestantDu(credit, 12 * (annee - 1)) - capitalRestantDu(credit, 12 * annee);
    return {
      annee,
      loyers: projet.loyerMensuel * (12 - vacance),
      interets: mensHA * moisPayes - amorti,
      assurancePret: assMens * moisPayes,
      charges: totalCharges(projet.charges),
      travaux: (options.travaux ?? []).filter((t) => t.annee === annee).reduce((s, t) => s + t.montant, 0),
    };
  });
}

/** Location vide, micro-foncier : (1 − abattement) × loyers, à la TMI + prélèvements sociaux. null si plafond dépassé. */
export function impotsMicroFoncier(flux: FluxAnnee[], tmi: number, f: Fisc = baremes.fiscalite): number[] | null {
  if (flux.some((a) => a.loyers > f.microFoncier.plafond)) return null;
  return flux.map((a) => a.loyers * (1 - f.microFoncier.abattement) * (tmi + f.psFoncier));
}

/**
 * Location vide, réel. Un déficit hors intérêts réduit le revenu global (plafonné) : c'est une
 * économie d'impôt à la TMI (impôt négatif). La part due aux intérêts et l'excédent se reportent
 * sur les revenus fonciers des années suivantes.
 */
export function impotsFoncierReel(flux: FluxAnnee[], tmi: number, f: Fisc = baremes.fiscalite): number[] {
  let reports: Report[] = [];
  return flux.map((a) => {
    reports = purger(reports, a.annee, f.deficitFoncier.reportAns);
    const autres = a.assurancePret + a.charges + a.travaux;
    const resultat = a.loyers - a.interets - autres;
    if (resultat >= 0) {
      const imposable = resultat - consommerReports(reports, resultat);
      return imposable * (tmi + f.psFoncier);
    }
    const partInterets = Math.max(0, a.interets - a.loyers);
    const partAutres = -resultat - partInterets;
    const imputable = Math.min(partAutres, f.deficitFoncier.plafondRevenuGlobal);
    reports.push({ annee: a.annee, montant: partInterets + partAutres - imputable });
    return -imputable * tmi;
  });
}

/** Meublé, micro-BIC : (1 − abattement) × loyers. null si plafond dépassé. */
export function impotsMicroBic(flux: FluxAnnee[], tmi: number, f: Fisc = baremes.fiscalite): number[] | null {
  if (flux.some((a) => a.loyers > f.microBic.plafond)) return null;
  return flux.map((a) => a.loyers * (1 - f.microBic.abattement) * (tmi + f.psLmnp));
}

export interface ResultatLmnpReel {
  impots: number[];
  /** Amortissements du bâti réellement déduits, cumulés à la fin de chaque année (réintégrés à la revente). */
  amortissementsBatiDeduits: number[];
}

/**
 * Meublé, réel : charges et intérêts déduits, puis amortissement du bâti (hors terrain, frais de notaire
 * compris) et du mobilier. L'amortissement ne peut pas créer de déficit : l'excédent se reporte sans limite.
 * Un déficit avant amortissement se reporte 10 ans sur les revenus du meublé.
 */
export function impotsLmnpReel(
  flux: FluxAnnee[],
  tmi: number,
  e: { prix: number; fraisNotaire: number; mobilier: number },
  f: Fisc = baremes.fiscalite,
): ResultatLmnpReel {
  const a = f.amortissement;
  const batiAnnuel = (e.prix * (1 + e.fraisNotaire) * (1 - a.partTerrain)) / a.dureeBatiAns;
  let deficits: Report[] = [];
  let reportBati = 0;
  let reportMobilier = 0;
  let cumulBati = 0;
  const impots: number[] = [];
  const amortissementsBatiDeduits: number[] = [];
  for (const x of flux) {
    deficits = purger(deficits, x.annee, f.deficitFoncier.reportAns);
    const bati = (x.annee <= a.dureeBatiAns ? batiAnnuel : 0) + reportBati;
    const mob = (x.annee <= a.dureeMobilierAns ? e.mobilier / a.dureeMobilierAns : 0) + reportMobilier;
    const avantAmort = x.loyers - x.interets - x.assurancePret - x.charges - x.travaux;
    let impot = 0;
    if (avantAmort < 0) {
      deficits.push({ annee: x.annee, montant: -avantAmort });
      reportBati = bati;
      reportMobilier = mob;
    } else {
      const apresDeficits = avantAmort - consommerReports(deficits, avantAmort);
      const deduit = Math.min(apresDeficits, bati + mob);
      // répartition au prorata entre bâti et mobilier
      const partBati = bati + mob > 0 ? (deduit * bati) / (bati + mob) : 0;
      cumulBati += partBati;
      reportBati = bati - partBati;
      reportMobilier = mob - (deduit - partBati);
      impot = (apresDeficits - deduit) * (tmi + f.psLmnp);
    }
    impots.push(impot);
    amortissementsBatiDeduits.push(cumulBati);
  }
  return { impots, amortissementsBatiDeduits };
}

/** Bailleur privé : amortissement annuel = base × taux (selon neuf / ancien et niveau), plafonné par foyer. */
export function amortissementBailleurPrive(
  e: { prix: number; bien: "neuf" | "ancien"; niveau: NiveauLoyer },
  f: Fisc = baremes.fiscalite,
): number {
  const b = f.bailleurPrive;
  return Math.min(e.prix * b.baseAmortissable * b.taux[e.bien][e.niveau], b.plafondAnnuel[e.niveau]);
}

/**
 * Bailleur privé : location vide au réel (déficit foncier comme en vide), plus l'amortissement annuel.
 * Choix prudents (à vérifier) : l'amortissement ne réduit que le revenu foncier positif, après les
 * déficits reportés ; sa part non utilisée est perdue. Renvoie aussi le cumul déduit (réintégré à la revente).
 */
export function impotsBailleurPrive(
  flux: FluxAnnee[],
  tmi: number,
  amortissementAnnuel: number,
  f: Fisc = baremes.fiscalite,
): { impots: number[]; amortissementsDeduits: number[] } {
  let reports: Report[] = [];
  let cumul = 0;
  const impots: number[] = [];
  const amortissementsDeduits: number[] = [];
  for (const a of flux) {
    reports = purger(reports, a.annee, f.deficitFoncier.reportAns);
    const autres = a.assurancePret + a.charges + a.travaux;
    const resultat = a.loyers - a.interets - autres;
    if (resultat >= 0) {
      const apresReports = resultat - consommerReports(reports, resultat);
      const deduit = Math.min(apresReports, amortissementAnnuel);
      cumul += deduit;
      impots.push((apresReports - deduit) * (tmi + f.psFoncier));
    } else {
      const partInterets = Math.max(0, a.interets - a.loyers);
      const partAutres = -resultat - partInterets;
      const imputable = Math.min(partAutres, f.deficitFoncier.plafondRevenuGlobal);
      reports.push({ annee: a.annee, montant: partInterets + partAutres - imputable });
      impots.push(-imputable * tmi);
    }
    amortissementsDeduits.push(cumul);
  }
  return { impots, amortissementsDeduits };
}

/** Abattement pour durée de détention (fraction, plafonnée à 1). */
export function abattementDetention(annees: number, bareme: readonly { de_annee: number; a_annee: number; taux_par_an: number }[]): number {
  let total = 0;
  for (const t of bareme) {
    const nb = Math.max(0, Math.min(annees, t.a_annee) - t.de_annee + 1);
    total += nb * t.taux_par_an;
  }
  return Math.min(1, total);
}

export interface ResultatPlusValue {
  plusValue: number;
  impot: number;
  /** Plus-value imposable au-delà du seuil de surtaxe : non calculée, à signaler. */
  surtaxePossible: boolean;
}

/**
 * Impôt sur la plus-value à la revente. Prix d'acquisition majoré des frais (réels ou forfait,
 * le plus favorable) et du forfait travaux après N ans ; en LMNP réel, diminué des amortissements déduits.
 */
export function impotPlusValue(
  e: { prixAchat: number; fraisNotaire: number; valeurVente: number; anneesDetention: number; amortissementsDeduits?: number },
  f: Fisc = baremes.fiscalite,
): ResultatPlusValue {
  const pv = f.plusValue;
  const frais = Math.max(e.fraisNotaire, pv.forfaitFraisAcquisition) * e.prixAchat;
  const travaux = e.anneesDetention > pv.forfaitTravauxApresAns ? pv.forfaitTravaux * e.prixAchat : 0;
  const prixCorrige = e.prixAchat + frais + travaux - (e.amortissementsDeduits ?? 0);
  const plusValue = Math.max(0, e.valeurVente - prixCorrige);
  const baseIr = plusValue * (1 - abattementDetention(e.anneesDetention, pv.abattementIr));
  const basePs = plusValue * (1 - abattementDetention(e.anneesDetention, pv.abattementPs));
  return { plusValue, impot: baseIr * pv.tauxIr + basePs * pv.tauxPs, surtaxePossible: baseIr > pv.surtaxeSeuil };
}

export interface AnneeApresImpots {
  annee: number;
  impot: number;
  impotPlusValue: number;
  surtaxePossible: boolean;
  /** Bailleur privé : revente avant la fin de l'engagement, l'avantage fiscal est repris. */
  avantagePerdu: boolean;
  effortApresImpots: number;
  gainNet: number;
}

export interface ProjectionApresImpots {
  regime: Regime;
  /** Option retenue (la moins chère sur l'horizon), et l'impôt cumulé de chaque option possible. */
  option: Option;
  totaux: Partial<Record<Option, number>>;
  mobilier: number;
  /** Bailleur privé : amortissement annuel retenu (0 sinon). */
  amortissementAnnuel: number;
  impotAnnee: (annee: number) => number;
  effortApresImpots: (annee: number) => number;
  gainNet: (annee: number) => number;
  annees: AnneeApresImpots[];
}

/** Projection locative après impôts : impôt annuel, effort, et gain net si tu revends à l'année y. */
export function projectionApresImpots(
  projet: ProjetLocatif,
  scenario: Scenario,
  options: OptionsProjection,
  fisc: EntreeFiscale,
  f: Fisc = baremes.fiscalite,
): ProjectionApresImpots {
  const horizon = options.horizonAns ?? 10;
  const avant = projectionLocative(projet, scenario, { ...options, horizonAns: horizon });
  const flux = fluxFiscaux(projet, scenario, options, horizon);
  const mobilier = fisc.regime === "lmnp" ? (fisc.mobilier ?? f.amortissement.mobilierDefaut) : 0;

  const somme = (t: number[]) => t.reduce((s, v) => s + v, 0);
  let candidats: { option: Option; impots: number[]; amort?: number[] }[] = [];
  /** Bailleur privé : impôts à retenir si tu revends avant la fin de l'engagement (avantage perdu). */
  let sansAvantage: number[] | null = null;
  let amortissementAnnuel = 0;
  if (fisc.regime === "bailleur") {
    amortissementAnnuel = amortissementBailleurPrive(
      { prix: projet.prix, bien: fisc.bien ?? "ancien", niveau: fisc.niveau ?? "intermediaire" },
      f,
    );
    const bp = impotsBailleurPrive(flux, fisc.tmi, amortissementAnnuel, f);
    candidats = [{ option: "reel", impots: bp.impots, amort: bp.amortissementsDeduits }];
    sansAvantage = impotsFoncierReel(flux, fisc.tmi, f);
  } else if (fisc.regime === "vide") {
    const micro = impotsMicroFoncier(flux, fisc.tmi, f);
    candidats = [...(micro ? [{ option: "micro" as const, impots: micro }] : []), { option: "reel", impots: impotsFoncierReel(flux, fisc.tmi, f) }];
  } else {
    const micro = impotsMicroBic(flux, fisc.tmi, f);
    const reel = impotsLmnpReel(flux, fisc.tmi, { prix: projet.prix, fraisNotaire: projet.fraisNotaire, mobilier }, f);
    candidats = [
      ...(micro ? [{ option: "micro" as const, impots: micro }] : []),
      { option: "reel", impots: reel.impots, amort: reel.amortissementsBatiDeduits },
    ];
  }
  const totaux = Object.fromEntries(candidats.map((c) => [c.option, somme(c.impots)])) as Partial<Record<Option, number>>;
  const choisi = candidats.reduce((m, c) => (somme(c.impots) < somme(m.impots) ? c : m));

  const annees: AnneeApresImpots[] = [];
  let cumul = 0;
  for (let y = 0; y <= horizon; y++) {
    const impot = y === 0 ? 0 : choisi.impots[y - 1];
    cumul += impot;
    const pv =
      y === 0
        ? { impot: 0, surtaxePossible: false }
        : impotPlusValue(
            {
              prixAchat: projet.prix,
              fraisNotaire: projet.fraisNotaire,
              valeurVente: avant.annees[y].valeur,
              anneesDetention: y,
              amortissementsDeduits: choisi.amort?.[y - 1] ?? 0,
            },
            f,
          );
    // Revente avant la fin de l'engagement : impôt recalculé sans amortissement (rien à réintégrer).
    const rompu = sansAvantage !== null && y > 0 && y < f.bailleurPrive.engagementAns;
    const cumulRetenu = rompu ? sansAvantage!.slice(0, y).reduce((t, v) => t + v, 0) : cumul;
    const pvRetenue = rompu
      ? impotPlusValue(
          { prixAchat: projet.prix, fraisNotaire: projet.fraisNotaire, valeurVente: avant.annees[y].valeur, anneesDetention: y },
          f,
        )
      : pv;
    annees.push({
      annee: y,
      impot,
      impotPlusValue: pvRetenue.impot,
      surtaxePossible: pvRetenue.surtaxePossible,
      avantagePerdu: rompu,
      effortApresImpots: y === 0 ? 0 : avant.effortAnnee(y) + impot,
      gainNet: avant.annees[y].gainNet - cumulRetenu - pvRetenue.impot - mobilier,
    });
  }
  return {
    regime: fisc.regime,
    option: choisi.option,
    totaux,
    mobilier,
    amortissementAnnuel,
    impotAnnee: (y) => annees[y].impot,
    effortApresImpots: (y) => annees[y].effortApresImpots,
    gainNet: (y) => annees[y].gainNet,
    annees,
  };
}
