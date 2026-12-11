/**
 * Tous les cas de cas-de-test.md, à 1 € près.
 * Hypothèses communes : assurance 0,30 %/an, garantie 1 %, apport 15 000 €, endettement 35 %.
 */
import { describe, expect, it } from "vitest";
import {
  arrondirCapacite,
  arrondirPrix,
  capaciteEmprunt,
  capitalRestantDu,
  comparatifPlacement,
  formatEuros,
  planApport,
  prixBienPossible,
  projectionLocative,
  type ProjetLocatif,
  type Scenario,
} from "@/lib/calcul";

const A_1_EURO = 1; // tolérance : écart strictement inférieur à 1 €
const proche = (obtenu: number, attendu: number) =>
  expect(Math.abs(obtenu - attendu)).toBeLessThan(A_1_EURO);

const HYP = {
  tauxAssuranceAnnuel: 0.003,
  tauxGarantie: 0.01,
  apport: 15_000,
  tauxEndettementMax: 0.35,
  fraisNotaireAncien: 0.075,
  fraisNotaireNeuf: 0.025,
};

describe("Capacité d'emprunt et prix du bien", () => {
  const lignes = [
    { revenus: 2400, credits: 0, taux: 0.039, duree: 25, mensMax: 840, capital: 153_472, horsAss: 801.63, ass: 38.37, ancien: 155_291, neuf: 162_866 },
    { revenus: 2400, credits: 0, taux: 0.038, duree: 20, mensMax: 840, capital: 135_376, horsAss: 806.16, ass: 33.84, ancien: 138_625, neuf: 145_388 },
    { revenus: 4400, credits: 150, taux: 0.037, duree: 25, mensMax: 1390, capital: 259_128, horsAss: 1325.22, ass: 64.78, ancien: 252_593, neuf: 264_914 },
    { revenus: 1800, credits: 0, taux: 0.043, duree: 25, mensMax: 630, capital: 110_615, horsAss: 602.35, ass: 27.65, ancien: 115_822, neuf: 121_472 },
    { revenus: 3000, credits: 200, taux: 0.0355, duree: 15, mensMax: 850, capital: 114_503, horsAss: 821.37, ass: 28.63, ancien: 119_403, neuf: 125_227 },
  ];

  it.each(lignes)(
    "$revenus €/mois, $credits € de crédits, $taux sur $duree ans",
    (l) => {
      const c = capaciteEmprunt({
        revenusNetsMensuels: l.revenus,
        creditsEnCours: l.credits,
        tauxAnnuel: l.taux,
        dureeAns: l.duree,
        tauxAssuranceAnnuel: HYP.tauxAssuranceAnnuel,
        tauxEndettementMax: HYP.tauxEndettementMax,
      });
      proche(c.mensualiteMax, l.mensMax);
      proche(c.capital, l.capital);
      proche(c.mensualiteHorsAssurance, l.horsAss);
      proche(c.assuranceMensuelle, l.ass);
      // la mensualité totale retombe exactement sur la mensualité max
      expect(c.mensualiteHorsAssurance + c.assuranceMensuelle).toBeCloseTo(l.mensMax, 6);

      const ancien = prixBienPossible({ capital: c.capital, apport: HYP.apport, tauxGarantie: HYP.tauxGarantie, fraisNotaire: HYP.fraisNotaireAncien });
      const neuf = prixBienPossible({ capital: c.capital, apport: HYP.apport, tauxGarantie: HYP.tauxGarantie, fraisNotaire: HYP.fraisNotaireNeuf });
      proche(ancien.prix, l.ancien);
      proche(neuf.prix, l.neuf);
    },
  );

  it("affiche « 153 500 € » de capacité et « 155 000 € » de prix ancien pour la première ligne", () => {
    const c = capaciteEmprunt({
      revenusNetsMensuels: 2400,
      creditsEnCours: 0,
      tauxAnnuel: 0.039,
      dureeAns: 25,
      tauxAssuranceAnnuel: HYP.tauxAssuranceAnnuel,
      tauxEndettementMax: HYP.tauxEndettementMax,
    });
    const { prix } = prixBienPossible({ capital: c.capital, apport: HYP.apport, tauxGarantie: HYP.tauxGarantie, fraisNotaire: HYP.fraisNotaireAncien });
    // Intl utilise des espaces insécables : on normalise pour comparer
    const normalise = (s: string) => s.replace(/\s/g, " ");
    expect(normalise(formatEuros(arrondirCapacite(c.capital)))).toBe("153 500 €");
    expect(normalise(formatEuros(arrondirPrix(prix)))).toBe("155 000 €");
  });
});

describe("Capital restant dû (153 472 € à 3,90 % sur 25 ans)", () => {
  const pret = { capital: 153_472.04, tauxAnnuel: 0.039, dureeAns: 25 };
  it.each([
    { ans: 1, attendu: 149_772 },
    { ans: 5, attendu: 133_444 },
    { ans: 10, attendu: 109_112 },
  ])("après $ans an(s) : $attendu €", ({ ans, attendu }) => {
    proche(capitalRestantDu(pret, ans * 12), attendu);
  });
});

describe("Projection locative (155 000 €, loyer 650 €, avant impôts)", () => {
  // Financé comme la première ligne : on reprend le capital calculé par le moteur, sans arrondi.
  const credit = capaciteEmprunt({
    revenusNetsMensuels: 2400,
    creditsEnCours: 0,
    tauxAnnuel: 0.039,
    dureeAns: 25,
    tauxAssuranceAnnuel: HYP.tauxAssuranceAnnuel,
    tauxEndettementMax: HYP.tauxEndettementMax,
  });
  const projet: ProjetLocatif = {
    prix: 155_000,
    fraisNotaire: HYP.fraisNotaireAncien,
    apport: HYP.apport,
    loyerMensuel: 650,
    charges: { taxeFonciere: 900, copropriete: 600, assurancePno: 150 },
    credit: { capital: credit.capital, tauxAnnuel: 0.039, dureeAns: 25, tauxAssuranceAnnuel: HYP.tauxAssuranceAnnuel },
  };

  const scenarios: { nom: string; scenario: Scenario; effort: number; g0: number; g1: number; g5: number; g10: number }[] = [
    { nom: "pessimiste", scenario: { croissancePrixAnnuelle: 0, moisVacance: 2 }, effort: 5230, g0: -13_472, g1: -15_002, g5: -19_594, g10: -21_412 },
    { nom: "central", scenario: { croissancePrixAnnuelle: 0.015, moisVacance: 1 }, effort: 4580, g0: -13_472, g1: -12_027, g5: -4_365, g10: 9_972 },
    { nom: "optimiste", scenario: { croissancePrixAnnuelle: 0.03, moisVacance: 0 }, effort: 3930, g0: -13_472, g1: -9_052, g5: 11_593, g10: 44_895 },
  ];

  it.each(scenarios)("scénario $nom", (s) => {
    const p = projectionLocative(projet, s.scenario);
    proche(p.effortAnnuel, s.effort);
    proche(p.gainNet(0), s.g0);
    proche(p.gainNet(1), s.g1);
    proche(p.gainNet(5), s.g5);
    proche(p.gainNet(10), s.g10);
  });

  it("rendement brut 5,03 % et net de charges 3,30 % (central)", () => {
    const p = projectionLocative(projet, { croissancePrixAnnuelle: 0.015, moisVacance: 1 });
    expect(p.rendementBrut * 100).toBeCloseTo(5.03, 2);
    expect(p.rendementNet * 100).toBeCloseTo(3.3, 2);
  });

  it("comparatif placement à 4 %/an (central) : 78 193 € contre 70 772 € à 10 ans", () => {
    const p = projectionLocative(projet, { croissancePrixAnnuelle: 0.015, moisVacance: 1 });
    const c = comparatifPlacement(p, { rendementAnnuel: 0.04, horizonAns: 10 });
    proche(c.placement, 78_193);
    proche(c.valeurNetteBien, 70_772);
  });
});

describe("Plan d'apport", () => {
  it("160 000 € visés, 4 000 € épargnés, 300 €/mois : 16 000 € en 40 mois (3 ans et 4 mois)", () => {
    const plan = planApport({ prixVise: 160_000, dejaEpargne: 4_000, epargneMensuelle: 300, apportConseillePct: 0.1 });
    proche(plan.apportConseille, 16_000);
    expect(plan.mois).toBe(40);
    expect(plan.annees).toBe(3);
    expect(plan.moisRestants).toBe(4);
  });
});
