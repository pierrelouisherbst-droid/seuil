/**
 * Lecture typée de data/baremes.json.
 * Les composants ne lisent jamais le JSON directement : ils passent par cet objet.
 */
import brut from "@/data/baremes.json";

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
