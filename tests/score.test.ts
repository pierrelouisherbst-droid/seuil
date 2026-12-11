/** Score banque : barème validé à l'étape 4 (CDI 25, apport 20, découvert 15, épargne 15, reste à vivre 15, crédits 10). */
import { describe, expect, it } from "vitest";
import { baremes, pointsPalier, seuilPalier, resteAVivreParAdulte, scoreBanque, type EntreeScore } from "@/lib/calcul";

const base: EntreeScore = {
  contrat: "cdi",
  decouvert: "jamais",
  credits: "aucun",
  dejaEpargne: 16_000,
  prixVise: 160_000,
  moisEpargne: 6,
  revenus: 2400,
  creditsMensuels: 0,
  adultes: 1,
  tauxEndettementMax: 0.35,
};
const points = (e: Partial<EntreeScore>) => Object.fromEntries(scoreBanque({ ...base, ...e }).lignes.map((l) => [l.id, l.points]));

describe("Barème", () => {
  it("le maximum fait 100 points, réparti comme validé", () => {
    const r = scoreBanque(base);
    expect(r.total).toBe(100);
    expect(Object.fromEntries(r.lignes.map((l) => [l.id, l.max]))).toEqual({
      contrat: 25, apport: 20, decouvert: 15, epargne: 15, reste_a_vivre: 15, credits: 10,
    });
    expect(r.lignes.map((l) => l.id)).toEqual(["contrat", "apport", "decouvert", "epargne", "reste_a_vivre", "credits"]);
    expect(r.conseils).toEqual([]);
    expect(r.verdict).toBe("Dossier solide");
  });

  it("stabilité du contrat", () => {
    expect(["cdi", "independant", "essai", "precaire", "sans"].map((c) => points({ contrat: c }).contrat)).toEqual([25, 18, 12, 6, 0]);
  });

  it("apport : ≥ 10 % → 20, ≥ 5 % → 10, plus de 0 → 5, rien → 0", () => {
    expect([16_000, 15_999, 8000, 7999, 1, 0].map((d) => points({ dejaEpargne: d }).apport)).toEqual([20, 10, 10, 5, 5, 0]);
    expect(points({ prixVise: 0 }).apport).toBe(0);
  });

  it("découvert, épargne, crédits", () => {
    expect(["jamais", "parfois", "souvent"].map((d) => points({ decouvert: d }).decouvert)).toEqual([15, 7, 0]);
    expect([12, 6, 5, 3, 2, 1, 0].map((m) => points({ moisEpargne: m }).epargne)).toEqual([15, 15, 8, 8, 4, 4, 0]);
    expect(["aucun", "etudiant_auto", "conso"].map((c) => points({ credits: c }).credits)).toEqual([10, 6, 2]);
  });

  it("reste à vivre = revenus − crédits − mensualité maximale, par adulte", () => {
    expect(resteAVivreParAdulte(base)).toBeCloseTo(2400 * 0.65, 9);
    expect(resteAVivreParAdulte({ ...base, revenus: 4400, adultes: 2 })).toBeCloseTo((4400 * 0.65) / 2, 9);
    // crédits au-delà de 35 % : plus de mensualité possible, il reste revenus − crédits
    expect(resteAVivreParAdulte({ ...base, revenus: 1500, creditsMensuels: 600 })).toBe(900);
    expect([1540, 1538, 1100, 1076].map((r) => points({ revenus: r }).reste_a_vivre)).toEqual([15, 8, 8, 0]);
  });

  it("verdicts : 75 et plus solide, 50 à 74 à renforcer, sinon fragile", () => {
    expect(scoreBanque({ ...base, moisEpargne: 4, credits: "etudiant_auto", decouvert: "parfois" }).total).toBe(100 - 7 - 4 - 8);
    expect(scoreBanque({ ...base, contrat: "essai", moisEpargne: 3, decouvert: "parfois" }).total).toBe(72);
    expect(scoreBanque({ ...base, contrat: "essai", moisEpargne: 3, decouvert: "parfois" }).verdict).toBe("Correct, à renforcer");
    expect(scoreBanque({ ...base, contrat: "essai", moisEpargne: 3, decouvert: "parfois", credits: "etudiant_auto" }).total).toBe(68);
    expect(scoreBanque({ ...base, contrat: "essai", moisEpargne: 5, decouvert: "parfois", credits: "conso" }).total).toBe(64);
    expect(scoreBanque({ ...base, contrat: "sans", decouvert: "souvent", moisEpargne: 0, credits: "conso" }).verdict).toBe("Fragile");
  });

  it("valeurs par défaut de l'écran (CDI, jamais à découvert, pas encore d'épargne, aucun crédit, 15 000 € pour 160 000 €)", () => {
    const r = scoreBanque({ ...base, dejaEpargne: 15_000, moisEpargne: 0 });
    expect(r.total).toBe(25 + 10 + 15 + 0 + 15 + 10);
  });

  it("un niveau inconnu est refusé", () => {
    expect(() => scoreBanque({ ...base, contrat: "rentier" })).toThrow(RangeError);
  });
});

describe("Conseils : chacun affiche les points qu'il rapporte, du plus rentable au moins rentable", () => {
  it("critères à niveaux : texte du barème et gain jusqu'au niveau visé", () => {
    const r = scoreBanque({ ...base, contrat: "precaire", credits: "conso", decouvert: "parfois" });
    expect(r.conseils.map((c) => [c.critere, c.gain])).toEqual([
      ["contrat", 19],
      ["decouvert", 8],
      ["credits", 8],
    ]);
    expect(r.conseils[0].texte).toMatch(/CDI/);
    expect(scoreBanque({ ...base, contrat: "sans" }).conseils[0]).toMatchObject({ critere: "contrat", gain: 6 });
  });

  it("critères chiffrés : on vise le meilleur palier, avec sa cible et tous les points gagnés", () => {
    const r = scoreBanque({ ...base, dejaEpargne: 9000, moisEpargne: 4, revenus: 1000 });
    expect(r.conseils).toEqual([
      { critere: "reste_a_vivre", gain: 15, cible: 1000 },
      { critere: "apport", gain: 10, cible: 0.1 },
      { critere: "epargne", gain: 7, cible: 6 },
    ]);
    expect(scoreBanque({ ...base, dejaEpargne: 0, moisEpargne: 0 }).conseils).toEqual([
      { critere: "apport", gain: 20, cible: 0.1 },
      { critere: "epargne", gain: 15, cible: 6 },
    ]);
  });

  it("indépendant : déjà un bon niveau, pas de conseil de contrat", () => {
    expect(scoreBanque({ ...base, contrat: "independant" }).conseils).toEqual([]);
  });

  it("paliers « au moins » et « plus de »", () => {
    expect(pointsPalier(0, [{ plus_de: 0, points: 5 }])).toBe(0);
    expect(pointsPalier(0, [{ des: 0, points: 5 }])).toBe(5);
    expect([seuilPalier({ des: 3, points: 1 }), seuilPalier({ plus_de: 0, points: 1 })]).toEqual([3, 0]);
  });
});

describe("Parcours d'achat", () => {
  it("délais lus dans les barèmes", () => {
    expect(baremes.parcoursAchat).toEqual({ retractationJours: 10, reflexionOffrePretJours: 10, compromisActeMois: 3 });
  });
});
