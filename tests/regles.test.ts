/**
 * Règles de CLAUDE.md sans chiffre dans cas-de-test.md : cohérence, cas limites, barèmes.
 */
import { describe, expect, it } from "vitest";
import baremesJson from "@/data/baremes.json";
import {
  arrondirCapacite,
  arrondirMensualite,
  arrondirPrix,
  baremes,
  capaciteEmprunt,
  capitalRestantDu,
  dureeMaxAutorisee,
  indiceSolidite,
  planApport,
  projectionLocative,
  stressTests,
  tauxPourProfil,
  valeurPlacement,
  type ProjetLocatif,
} from "@/lib/calcul";
import { pretLigne1 } from "./fixtures";

const projetType: ProjetLocatif = {
  prix: 155_000,
  fraisNotaire: 0.075,
  apport: 15_000,
  loyerMensuel: 650,
  charges: { taxeFonciere: 900, copropriete: 600, assurancePno: 150 },
  credit: { ...pretLigne1, tauxAssuranceAnnuel: 0.003 },
};
const central = { croissancePrixAnnuelle: 0.015, moisVacance: 1 };

describe("baremes.json", () => {
  it("chaque valeur porte sa source, sa date et un drapeau a_verifier (les siens ou ceux de son groupe)", () => {
    // Conventions du kit : la date s'appelle verifie_le, et un groupe (frais_notaire,
    // prélèvements sociaux…) peut donner source, date et a_verifier pour toutes ses valeurs.
    type Herite = { source: boolean; date: boolean; aVerifier: boolean };
    const lire = (n: Record<string, unknown>, parent: Herite): Herite => ({
      source:
        parent.source ||
        (typeof n.source === "string" && n.source.length > 0) ||
        (Array.isArray(n.sources) && n.sources.length > 0),
      date: parent.date || typeof n.verifie_le === "string" || typeof n.date === "string",
      aVerifier: parent.aVerifier || typeof n.a_verifier === "boolean",
    });
    const manquants: string[] = [];
    const parcourir = (noeud: unknown, chemin: string, parent: Herite) => {
      if (!noeud || typeof noeud !== "object" || Array.isArray(noeud)) return;
      const n = noeud as Record<string, unknown>;
      const h = lire(n, parent);
      if ("valeur" in n) {
        if (!h.source) manquants.push(`${chemin}.source`);
        if (!h.date) manquants.push(`${chemin}.date`);
        if (!h.aVerifier) manquants.push(`${chemin}.a_verifier`);
        return;
      }
      for (const [cle, v] of Object.entries(n)) parcourir(v, chemin ? `${chemin}.${cle}` : cle, h);
    };
    parcourir(baremesJson, "", { source: false, date: false, aVerifier: false });
    expect(manquants).toEqual([]);
  });

  it("expose les hypothèses de cas-de-test.md par défaut", () => {
    expect(baremes.tauxEndettementMax).toBe(0.35);
    expect(baremes.tauxAssuranceAnnuel).toBe(0.0015);
    expect(baremes.tauxGarantie).toBe(0.01);
    expect(baremes.fraisNotaire).toEqual({ ancien: 0.075, neuf: 0.025 });
    expect(baremes.apportConseillePct).toBe(0.1);
    expect(baremes.scenarios.central).toEqual(central);
  });
});

describe("Taux et durée", () => {
  it("le taux dépend du profil et de la durée", () => {
    expect(tauxPourProfil("moyen", 25)).toBe(0.039);
    expect(tauxPourProfil("moyen", 20)).toBe(0.038);
    expect(tauxPourProfil("excellent", 25)).toBeLessThan(tauxPourProfil("moyen", 25));
    expect(tauxPourProfil("fragile", 25)).toBeGreaterThan(tauxPourProfil("moyen", 25));
  });

  it("une durée hors grille prend la tranche supérieure (18 ans → 20 ans, 27 ans → 25 ans)", () => {
    expect(tauxPourProfil("moyen", 18)).toBe(tauxPourProfil("moyen", 20));
    expect(tauxPourProfil("moyen", 27)).toBe(tauxPourProfil("moyen", 25));
    expect(tauxPourProfil("moyen", 10)).toBe(tauxPourProfil("moyen", 15));
  });

  it("25 ans max, 27 ans seulement pour le neuf, la construction ou des travaux ≥ 10 %", () => {
    expect(dureeMaxAutorisee({ type: "ancien" })).toBe(25);
    expect(dureeMaxAutorisee({ type: "neuf" })).toBe(27);
    expect(dureeMaxAutorisee({ type: "construction" })).toBe(27);
    expect(dureeMaxAutorisee({ type: "ancien", partTravaux: 0.1 })).toBe(27);
    expect(dureeMaxAutorisee({ type: "ancien", partTravaux: 0.09 })).toBe(25);
  });

  it("refuse une durée au-delà du maximum", () => {
    expect(() =>
      capaciteEmprunt({ revenusNetsMensuels: 2400, creditsEnCours: 0, tauxAnnuel: 0.039, dureeAns: 30, tauxAssuranceAnnuel: 0.003, tauxEndettementMax: 0.35 }),
    ).toThrow(/27 ans/);
  });

  it("capacité nulle si les crédits en cours mangent toute la marge", () => {
    const c = capaciteEmprunt({ revenusNetsMensuels: 1000, creditsEnCours: 400, tauxAnnuel: 0.039, dureeAns: 25, tauxAssuranceAnnuel: 0.003, tauxEndettementMax: 0.35 });
    expect(c.mensualiteMax).toBe(0);
    expect(c.capital).toBe(0);
  });

  it("taux à 0 % : pas de division par zéro", () => {
    const c = capaciteEmprunt({ revenusNetsMensuels: 2400, creditsEnCours: 0, tauxAnnuel: 0, dureeAns: 20, tauxAssuranceAnnuel: 0, tauxEndettementMax: 0.35 });
    expect(c.capital).toBeCloseTo(840 * 240, 6);
    expect(capitalRestantDu({ capital: 240_000, tauxAnnuel: 0, dureeAns: 20 }, 120)).toBeCloseTo(120_000, 6);
  });

  it("le capital restant dû vaut le capital au départ et 0 à la fin", () => {
    const pret = pretLigne1;
    expect(capitalRestantDu(pret, 0)).toBeCloseTo(pret.capital, 6);
    expect(capitalRestantDu(pret, 300)).toBeCloseTo(0, 6);
    expect(capitalRestantDu(pret, 360)).toBe(0);
  });
});

describe("Arrondis d'affichage", () => {
  it("capacité à 500 €, prix à 1 000 €, mensualité à l'euro", () => {
    expect(arrondirCapacite(153_472)).toBe(153_500);
    expect(arrondirCapacite(153_200)).toBe(153_000);
    expect(arrondirPrix(155_291)).toBe(155_000);
    expect(arrondirPrix(155_500)).toBe(156_000);
    expect(arrondirMensualite(801.63)).toBe(802);
  });
});

describe("Plan d'apport, cas limites", () => {
  it("apport déjà atteint : 0 mois", () => {
    expect(planApport({ prixVise: 160_000, dejaEpargne: 20_000, epargneMensuelle: 300, apportConseillePct: 0.1 }).mois).toBe(0);
  });
  it("aucune épargne mensuelle : pas de date", () => {
    expect(planApport({ prixVise: 160_000, dejaEpargne: 4_000, epargneMensuelle: 0, apportConseillePct: 0.1 }).mois).toBeNull();
  });
});

describe("Projection locative, cohérence", () => {
  it("renvoie les années 0 à 10", () => {
    const p = projectionLocative(projetType, central);
    expect(p.annees.map((a) => a.annee)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(p.annees[10].gainNet).toBeCloseTo(p.gainNet(10), 6);
  });

  it("une fois le crédit remboursé, la mensualité ne compte plus dans l'effort", () => {
    const court: ProjetLocatif = { ...projetType, credit: { ...projetType.credit, dureeAns: 5 } };
    const p = projectionLocative(court, central);
    const charges = 1650;
    const loyers = 650 * 11;
    // entre l'année 6 et l'année 7 : plus de mensualité, seul le cash-flow locatif compte
    const delta = p.gainNet(7) - p.gainNet(6);
    const valeur = (y: number) => 155_000 * 1.015 ** y;
    expect(delta).toBeCloseTo(valeur(7) - valeur(6) + loyers - charges, 6);
  });
});

describe("Stress tests", () => {
  const resultats = stressTests(projetType, central);
  const parId = Object.fromEntries(resultats.map((r) => [r.id, r]));
  const reference = projectionLocative(projetType, central).gainNet(10);

  it("propose les quatre chocs de CLAUDE.md", () => {
    expect(resultats.map((r) => r.id)).toEqual(["vacance", "taxe-fonciere", "travaux", "baisse-prix"]);
  });

  it("chaque choc dégrade le gain à 10 ans", () => {
    for (const r of resultats) expect(r.gainNet10).toBeLessThan(reference);
  });

  it("effort de référence (central) : 4 580 € à 1 € près, comme dans cas-de-test.md", () => {
    expect(Math.abs(projectionLocative(projetType, central).effortAnnuel - 4580)).toBeLessThan(1);
  });

  it("vacance +3 mois : effort annuel +1 950 €", () => {
    expect(Math.abs(parId.vacance.projection.effortAnnuel - 4580 - 3 * 650)).toBeLessThan(1);
  });

  it("taxe foncière +30 % : 270 €/an de plus", () => {
    expect(Math.abs(parId["taxe-fonciere"].projection.effortAnnuel - 4580 - 270)).toBeLessThan(1);
  });

  it("travaux de 8 000 € en année 3 : rien avant, −8 000 € à partir de l'année 3", () => {
    const p = parId.travaux.projection;
    const ref = projectionLocative(projetType, central);
    expect(p.gainNet(2)).toBeCloseTo(ref.gainNet(2), 6);
    expect(ref.gainNet(3) - p.gainNet(3)).toBeCloseTo(8000, 6);
    expect(reference - p.gainNet(10)).toBeCloseTo(8000, 6);
  });

  it("prix −10 % : la valeur à 10 ans perd 10 %", () => {
    expect(reference - parId["baisse-prix"].gainNet10).toBeCloseTo(0.1 * 155_000 * 1.015 ** 10, 6);
  });

  it("indice de solidité : > 20 000 € Solide, > 0 Correct, sinon Fragile", () => {
    expect(indiceSolidite(20_001)).toBe("Solide");
    expect(indiceSolidite(20_000)).toBe("Correct");
    expect(indiceSolidite(1)).toBe("Correct");
    expect(indiceSolidite(0)).toBe("Fragile");
    expect(indiceSolidite(-5000)).toBe("Fragile");
    expect(parId.vacance.indice).toBe(indiceSolidite(parId.vacance.gainNet10));
  });
});

describe("Placement", () => {
  it("sans rendement, on retrouve la somme versée", () => {
    expect(valeurPlacement({ capitalInitial: 15_000, versementMensuel: 100, rendementAnnuel: 0, mois: 120 })).toBeCloseTo(27_000, 6);
  });
  it("12 mois à 4 %/an sans versement : +4 % exactement", () => {
    expect(valeurPlacement({ capitalInitial: 10_000, versementMensuel: 0, rendementAnnuel: 0.04, mois: 12 })).toBeCloseTo(10_400, 6);
  });
});

describe("Garde-fous", () => {
  it("formatPourcent : « 5,03 % »", async () => {
    const { formatPourcent } = await import("@/lib/calcul");
    expect(formatPourcent(0.050322).replace(/\s/g, " ")).toBe("5,03 %");
  });
  it("refuse une durée nulle", async () => {
    const { coefficientAnnuite } = await import("@/lib/calcul");
    expect(() => coefficientAnnuite(0.039, 0)).toThrow(RangeError);
  });
  it("refuse un horizon de comparaison hors projection", async () => {
    const { comparatifPlacement } = await import("@/lib/calcul");
    const p = projectionLocative(projetType, central, { horizonAns: 5 });
    expect(() => comparatifPlacement(p, { rendementAnnuel: 0.04, horizonAns: 10 })).toThrow(RangeError);
  });
});

describe("Coût du crédit, TAEG et usure", () => {
  it("coût total : 840 € × 300 mois − 153 472 € ≈ 98 528 € (98 500 € dans la maquette)", async () => {
    const { coutTotalCredit } = await import("@/lib/calcul");
    expect(Math.abs(coutTotalCredit({ ...pretLigne1, tauxAssuranceAnnuel: 0.003 }) - 98_528)).toBeLessThan(1);
  });

  it("sans frais ni assurance, le TAEG est le taux nominal converti en actuariel", async () => {
    const { taegActuariel, mensualiteHorsAssurance } = await import("@/lib/calcul");
    const m = mensualiteHorsAssurance(pretLigne1);
    const taeg = taegActuariel({ capital: pretLigne1.capital, mensualite: m, mois: 300, fraisInitiaux: 0 });
    expect(taeg).toBeCloseTo((1 + 0.039 / 12) ** 12 - 1, 9);
  });

  it("l'assurance et la garantie font monter le TAEG", async () => {
    const { taegActuariel } = await import("@/lib/calcul");
    const taeg = taegActuariel({ capital: pretLigne1.capital, mensualite: 840, mois: 300, fraisInitiaux: 0.01 * pretLigne1.capital });
    expect(taeg).toBeGreaterThan(0.0397);
    expect(taeg).toBeLessThan(baremes.tauxUsure20AnsEtPlus);
  });

  it("cas limites du TAEG : rien reçu ou mensualités qui ne remboursent même pas le capital", async () => {
    const { taegActuariel } = await import("@/lib/calcul");
    expect(taegActuariel({ capital: 1000, mensualite: 10, mois: 12, fraisInitiaux: 1000 })).toBe(0);
    expect(taegActuariel({ capital: 1000, mensualite: 10, mois: 12, fraisInitiaux: 0 })).toBe(0);
    expect(taegActuariel({ capital: 1000, mensualite: 0, mois: 12, fraisInitiaux: 0 })).toBe(0);
  });

  it("alerte usure : 5,5 % sur 25 ans dépasse le seuil de 5,40 %", async () => {
    const { verifierUsure, mensualiteHorsAssurance } = await import("@/lib/calcul");
    const pret = { capital: 150_000, tauxAnnuel: 0.055, dureeAns: 25 };
    const r = verifierUsure({ capital: 150_000, mensualite: mensualiteHorsAssurance(pret), mois: 300, fraisInitiaux: 0, dureeAns: 25 });
    expect(r.seuil).toBeCloseTo(0.054, 12);
    expect(r.depasse).toBe(true);
  });

  it("le seuil suit la durée : 4,09 % sous 10 ans, 4,68 % de 10 à 20 ans, 5,40 % au-delà", async () => {
    const { seuilUsure, verifierUsure } = await import("@/lib/calcul");
    expect(seuilUsure(7)).toBeCloseTo(0.0409, 12);
    expect(seuilUsure(15)).toBeCloseTo(0.0468, 12);
    expect(seuilUsure(20)).toBeCloseTo(0.054, 12);
    const r = verifierUsure({ capital: 100_000, mensualite: 800, mois: 180, fraisInitiaux: 1000, dureeAns: 15 });
    expect(r.seuil).toBeCloseTo(0.0468, 12);
    expect(r.depasse).toBe(true); // 800 €/mois sur 15 ans pour 99 000 € reçus : bien au-dessus de 4,68 %
  });
});

describe("Stress tests cumulés", () => {
  it("cumuler deux chocs dégrade plus que chacun seul", async () => {
    const { appliquerStress } = await import("@/lib/calcul");
    const gain = (ids: Parameters<typeof appliquerStress>[1]) => {
      const c = appliquerStress({ projet: projetType, scenario: central, options: {} }, ids);
      return projectionLocative(c.projet, c.scenario, c.options).gainNet(10);
    };
    expect(gain(["vacance", "travaux"])).toBeLessThan(Math.min(gain(["vacance"]), gain(["travaux"])));
    expect(gain([])).toBeCloseTo(projectionLocative(projetType, central).gainNet(10), 9);
  });

  it("baisse de prix appliquée deux fois : −10 % puis −10 %", async () => {
    const { appliquerStress } = await import("@/lib/calcul");
    const c = appliquerStress({ projet: projetType, scenario: central, options: { decoteValeur: 0.1 } }, ["baisse-prix"]);
    expect(c.options.decoteValeur).toBeCloseTo(0.19, 12);
  });
});
