/**
 * Lecture typée de data/baremes.json.
 * Les composants ne lisent jamais le JSON directement : ils passent par cet objet.
 */
import brut from "@/data/baremes.json";
import type { BaremeScore } from "./score";

export type Profil = "excellent" | "moyen" | "fragile";
export type TypeBien = "ancien" | "neuf";
export type NomScenario = "pessimiste" | "central" | "optimiste";

export interface Scenario {
  /** Croissance annuelle du prix du bien (0,015 = +1,5 %/an). */
  croissancePrixAnnuelle: number;
  /** Mois sans locataire par an. */
  moisVacance: number;
}

export interface ParametresStress {
  vacanceMoisSupplementaires: number;
  hausseTaxeFonciere: number;
  travauxMontant: number;
  travauxAnnee: number;
  baissePrix: number;
}

export interface SeuilsSolidite {
  solide: number;
  correct: number;
  horizonAns: number;
}

const sc = brut.projections.scenarios;
const scenario = (n: NomScenario): Scenario => ({
  croissancePrixAnnuelle: sc[n].croissance_prix,
  moisVacance: sc[n].mois_vacance,
});

/** Le kit exprime les taux en pourcentage (3.90) : on les convertit en fraction (0,039). */
const enFraction = (pourcent: number): number => pourcent / 100;

/** Grille des taux : profil → durée (ans) → taux annuel. Les clés non numériques (source) sont ignorées. */
const grilleTaux = Object.fromEntries(
  (["excellent", "moyen", "fragile"] as const).map((profil) => [
    profil,
    Object.fromEntries(
      Object.entries(brut.credit.taux_par_profil[profil])
        .filter(([cle]) => /^\d+$/.test(cle))
        .map(([d, t]) => [Number(d), enFraction(t as number)]),
    ),
  ]),
) as Record<Profil, Record<number, number>>;

const st = brut.projections.stress_tests;

/** Source affichée à côté du taux retenu, par profil. */
const sourcesTaux = {
  excellent: brut.credit.taux_par_profil.excellent.source,
  moyen: brut.credit.taux_par_profil.moyen.source,
  fragile: brut.credit.taux_par_profil.fragile.source,
} satisfies Record<Profil, string>;

const bp = brut.fiscalite_locative.statut_bailleur_prive;

export const baremes = {
  /** Date de dernière mise à jour des barèmes (AAAA-MM-JJ). */
  majGlobale: brut.maj_globale,
  sourcesTaux,
  sourceEndettement: brut.credit.taux_endettement_max.source,
  /** Seuil de l'usure pour les prêts de 20 ans et plus (taux annuel, fraction). */
  tauxUsure20AnsEtPlus: brut.credit.taux_usure_20_ans_et_plus.valeur / 100,
  periodeUsure: brut.credit.taux_usure_20_ans_et_plus.periode,
  prelevementsSociaux: {
    locationVide: brut.fiscalite_locative.prelevements_sociaux.revenus_fonciers_location_vide.valeur,
    lmnp: brut.fiscalite_locative.prelevements_sociaux.meuble_lmnp_bic.valeur,
  },
  ptz: brut.ptz.logements,
  tauxUsureMoins10Ans: brut.credit.taux_usure_moins_10_ans.valeur / 100,
  tauxUsure10A20Ans: brut.credit.taux_usure_10_a_20_ans.valeur / 100,
  fiscalite: {
    tranches: brut.tranches_marginales.valeur,
    microFoncier: {
      abattement: brut.fiscalite_locative.micro_foncier.abattement,
      plafond: brut.fiscalite_locative.micro_foncier.plafond_recettes,
    },
    deficitFoncier: {
      plafondRevenuGlobal: brut.fiscalite_locative.deficit_foncier.plafond_revenu_global,
      reportAns: brut.fiscalite_locative.deficit_foncier.report_ans,
    },
    microBic: {
      abattement: brut.fiscalite_locative.micro_bic_longue_duree.abattement,
      plafond: brut.fiscalite_locative.micro_bic_longue_duree.plafond_recettes,
    },
    amortissement: {
      partTerrain: brut.fiscalite_locative.lmnp_reel.amortissement.part_terrain,
      dureeBatiAns: brut.fiscalite_locative.lmnp_reel.amortissement.duree_bati_ans,
      dureeMobilierAns: brut.fiscalite_locative.lmnp_reel.amortissement.duree_mobilier_ans,
      mobilierDefaut: brut.fiscalite_locative.lmnp_reel.amortissement.mobilier_defaut,
    },
    psFoncier: brut.fiscalite_locative.prelevements_sociaux.revenus_fonciers_location_vide.valeur,
    psLmnp: brut.fiscalite_locative.prelevements_sociaux.meuble_lmnp_bic.valeur,
    plusValue: {
      tauxIr: brut.plus_value_immobiliere.taux_ir,
      tauxPs: brut.fiscalite_locative.prelevements_sociaux.plus_values_immobilieres.valeur,
      abattementIr: brut.plus_value_immobiliere.abattement_ir,
      abattementPs: brut.plus_value_immobiliere.abattement_ps,
      forfaitFraisAcquisition: brut.plus_value_immobiliere.forfait_frais_acquisition,
      forfaitTravaux: brut.plus_value_immobiliere.forfait_travaux,
      forfaitTravauxApresAns: brut.plus_value_immobiliere.forfait_travaux_apres_ans,
      surtaxeSeuil: brut.plus_value_immobiliere.surtaxe_seuil,
    },
    bailleurPrive: {
      baseAmortissable: bp.base_amortissable.valeur,
      taux: { neuf: bp.taux_amortissement.neuf, ancien: bp.taux_amortissement.ancien_renove },
      plafondAnnuel: bp.plafond_annuel_par_foyer,
      engagementAns: bp.engagement_location_ans,
      seuilTravauxAncien: bp.seuil_travaux_ancien.valeur,
      source: bp.source,
      verifieLe: bp.verifie_le,
    },
    placement: {
      pfuCompteTitres: brut.fiscalite_placement.compte_titres_pfu.valeur,
      assuranceVie: {
        abattementSeul: brut.fiscalite_placement.assurance_vie_8_ans.abattement_seul,
        abattementCouple: brut.fiscalite_placement.assurance_vie_8_ans.abattement_couple,
        tauxIr: brut.fiscalite_placement.assurance_vie_8_ans.taux_ir,
        ps: brut.fiscalite_placement.assurance_vie_8_ans.prelevements_sociaux,
        dureeMinAns: brut.fiscalite_placement.assurance_vie_8_ans.duree_min_ans,
      },
    },
  },
  scoreBanque: brut.score_banque as BaremeScore,
  dossierBanque: {
    pieces: brut.dossier_banque.pieces as string[],
    pieceLocatif: brut.dossier_banque.piece_locatif,
  },
  carte: {
    seuilsSurface: brut.carte.seuils_surface_m2 as [number, number],
    ventesMinClassement: brut.carte.ventes_min_classement,
  },
  analyseAnnonce: {
    toleranceFine: brut.analyse_annonce.zone_au_prix_repere_fin,
    toleranceMoyenne: brut.analyse_annonce.zone_au_prix_repere_moins_precis,
  },
  dpeInterdictionLocation: {
    G: brut.dpe_interdiction_location.G,
    F: brut.dpe_interdiction_location.F,
    E: brut.dpe_interdiction_location.E,
  } as Record<string, string>,
  parcoursAchat: {
    retractationJours: brut.parcours_achat.retractation_compromis_jours.valeur,
    reflexionOffrePretJours: brut.parcours_achat.reflexion_offre_pret_jours.valeur,
    compromisActeMois: brut.parcours_achat.delai_compromis_acte_mois.valeur,
  },
  hausseLoyersDefaut: brut.projections.hausse_loyers_defaut.valeur,
  loyerActuelDefaut: brut.projections.loyer_actuel_defaut.valeur,
  tauxEndettementMax: brut.credit.taux_endettement_max.valeur,
  dureeMaxAns: brut.credit.duree_max_ans.valeur,
  dureeMaxDerogatoireAns: brut.credit.duree_max_ans.exception.valeur,
  seuilTravauxDerogatoire: brut.credit.seuil_travaux_duree_derogatoire.valeur,
  grilleTaux,
  tauxAssuranceAnnuel: brut.credit.taux_assurance_annuel.valeur,
  tauxGarantie: brut.credit.taux_garantie.valeur,
  fraisNotaire: {
    ancien: brut.frais_notaire.ancien.valeur,
    neuf: brut.frais_notaire.neuf.valeur,
  } satisfies Record<TypeBien, number>,
  apportConseillePct: brut.apport_conseille_pct.valeur,
  scenarios: {
    pessimiste: scenario("pessimiste"),
    central: scenario("central"),
    optimiste: scenario("optimiste"),
  } satisfies Record<NomScenario, Scenario>,
  stress: {
    vacanceMoisSupplementaires: st.vacance_supplementaire_mois,
    hausseTaxeFonciere: st.hausse_taxe_fonciere,
    travauxMontant: st.travaux_imprevus.montant,
    travauxAnnee: st.travaux_imprevus.annee,
    baissePrix: st.baisse_prix,
  } satisfies ParametresStress,
  solidite: {
    solide: brut.projections.indice_solidite.valeur.seuil_solide,
    correct: brut.projections.indice_solidite.valeur.seuil_correct,
    horizonAns: brut.projections.indice_solidite.valeur.horizon_ans,
  } satisfies SeuilsSolidite,
  rendementPlacementDefaut: brut.projections.rendement_placement_defaut.valeur,
  arrondis: brut.arrondis_affichage.valeur,
} as const;

export type Baremes = typeof baremes;
