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

/*
 * VALEURS ABSENTES DE data/baremes.json (kit) — reprises de CLAUDE.md en attendant
 * qu'on décide de les ajouter au JSON. Aucune n'est un chiffre de marché ; le seuil
 * de travaux vient de la règle HCSF citée en texte dans duree_max_ans.exception.cas.
 */
const MANQUANTS_DANS_LE_JSON = {
  seuilTravauxDerogatoire: 0.1, // CLAUDE.md : « travaux ≥ 10 % » (HCSF)
  solidite: { solide: 20_000, correct: 0, horizonAns: 10 }, // CLAUDE.md : indice de solidité
  rendementPlacementDefaut: 0.04, // cas-de-test.md : placement à 4 %/an
  arrondis: { capacite: 500, prix: 1000, mensualite: 1 }, // CLAUDE.md : arrondis à l'affichage
} as const;

export const baremes = {
  tauxEndettementMax: brut.credit.taux_endettement_max.valeur,
  dureeMaxAns: brut.credit.duree_max_ans.valeur,
  dureeMaxDerogatoireAns: brut.credit.duree_max_ans.exception.valeur,
  seuilTravauxDerogatoire: MANQUANTS_DANS_LE_JSON.seuilTravauxDerogatoire,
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
  solidite: MANQUANTS_DANS_LE_JSON.solidite satisfies SeuilsSolidite,
  rendementPlacementDefaut: MANQUANTS_DANS_LE_JSON.rendementPlacementDefaut,
  arrondis: MANQUANTS_DANS_LE_JSON.arrondis,
} as const;

export type Baremes = typeof baremes;
