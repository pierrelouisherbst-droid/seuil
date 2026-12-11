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

const s = brut.scenarios.valeur;
const scenario = (n: NomScenario): Scenario => ({
  croissancePrixAnnuelle: s[n].croissance_prix_annuelle,
  moisVacance: s[n].mois_vacance,
});

/** Grille des taux : profil → durée (ans) → taux annuel. */
const grilleTaux: Record<Profil, Record<number, number>> = Object.fromEntries(
  Object.entries(brut.taux_credit.valeur).map(([profil, parDuree]) => [
    profil,
    Object.fromEntries(Object.entries(parDuree).map(([d, t]) => [Number(d), t])),
  ]),
) as Record<Profil, Record<number, number>>;

const st = brut.stress_tests.valeur;
const so = brut.indice_solidite.valeur;

export const baremes = {
  tauxEndettementMax: brut.endettement.taux_max.valeur,
  dureeMaxAns: brut.duree.max_ans.valeur,
  dureeMaxDerogatoireAns: brut.duree.max_ans_derogatoire.valeur,
  seuilTravauxDerogatoire: brut.duree.seuil_travaux_derogatoire.valeur,
  grilleTaux,
  tauxAssuranceAnnuel: brut.assurance_emprunteur.taux_annuel.valeur,
  tauxGarantie: brut.garantie.taux.valeur,
  fraisNotaire: {
    ancien: brut.frais_notaire.ancien.valeur,
    neuf: brut.frais_notaire.neuf.valeur,
  } satisfies Record<TypeBien, number>,
  apportConseillePct: brut.apport.conseille_pct.valeur,
  scenarios: {
    pessimiste: scenario("pessimiste"),
    central: scenario("central"),
    optimiste: scenario("optimiste"),
  } satisfies Record<NomScenario, Scenario>,
  stress: {
    vacanceMoisSupplementaires: st.vacance_mois_supplementaires,
    hausseTaxeFonciere: st.hausse_taxe_fonciere,
    travauxMontant: st.travaux_montant,
    travauxAnnee: st.travaux_annee,
    baissePrix: st.baisse_prix,
  } satisfies ParametresStress,
  solidite: {
    solide: so.seuil_solide,
    correct: so.seuil_correct,
    horizonAns: so.horizon_ans,
  } satisfies SeuilsSolidite,
  rendementPlacementDefaut: brut.placement.rendement_defaut.valeur,
  arrondis: brut.arrondis.valeur,
} as const;

export type Baremes = typeof baremes;
