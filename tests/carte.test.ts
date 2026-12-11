import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  classeSurface,
  etatCommune,
  etatsCommunes,
  formatEurosM2,
  meilleuresCommunes,
  type DonneesAlsace,
  type FichierDvf,
  type FichierLoyers,
} from "@/lib/calcul";

const dvf: FichierDvf = {
  departement: "01",
  source: "DVF test",
  url: "https://exemple.test",
  periode: { debut: "2023-01-02", fin: "2025-12-31" },
  departement_entier: { appartement: { prixM2: 2000, ventes: 900 }, maison: { prixM2: 1500, ventes: 300 } },
  communes: {
    "01001": { nom: "Ville-Test", cp: ["01000"], appartement: { prixM2: 2500, ventes: 40 }, maison: null },
    "01002": { nom: "Saint-Essai", cp: ["01100"], appartement: { prixM2: 4000, ventes: 12 }, maison: { prixM2: 1800, ventes: 6 } },
    "01003": { nom: "Pas-Cher", cp: ["01200"], appartement: { prixM2: 1000, ventes: 8 }, maison: null },
  },
};
const loyers: FichierLoyers = {
  departement: "01",
  source: "Estimations test",
  jeu: "Carte test",
  url: "https://exemple.test",
  periode: "3e trimestre 2025",
  precisions: "charges comprises",
  communes: {
    "01001": { appartement: { m2: 12.5, niveau: "commune", fiable: true }, maison: { m2: 10, niveau: "maille", fiable: false } },
  },
};
const notaires: DonneesAlsace = {
  zones: [
    { code: "68", nom: "Haut-Rhin", niveau: "departement", appartement_ancien_m2: 1800, periode: "2024", source: "Notaires test" },
    { code: "SECT", nom: "Secteur test", niveau: "intercommunalite", parent: "68", membres: ["68999"], appartement_ancien_m2: 2100 },
    { code: "68002", nom: "Avec-Chiffre", niveau: "commune", parent: "68", appartement_ancien_m2: 2500 },
  ],
};

describe("classeSurface : les trois teintes de la carte", () => {
  it("seuils du barème (40 et 60 m²), bornes comprises dans la classe du dessus", () => {
    expect(classeSurface(39.9)).toBe("petit");
    expect(classeSurface(40)).toBe("moyen");
    expect(classeSurface(59.9)).toBe("moyen");
    expect(classeSurface(60)).toBe("grand");
    expect(classeSurface(null)).toBe("sans");
  });
  it("seuils personnalisés", () => {
    expect(classeSurface(25, [20, 30])).toBe("moyen");
  });
});

describe("etatCommune : surface achetable, repère et loyer", () => {
  it("commune DVF avec médiane : surface = budget / prix au m², rendement brut avec la carte des loyers", () => {
    const e = etatCommune({ code: "01001", nom: "Ville-Test", type: "appartement", budget: 150_000, dvf, loyers });
    expect(e.surface).toBe(60);
    expect(e.classe).toBe("grand");
    expect(e.estimee).toBe(false);
    expect(e.reference?.prixM2).toBe(2500);
    expect(e.loyer).toEqual({ m2: 12.5, niveau: "commune", fiable: true });
    expect(e.rendementBrut).toBeCloseTo((12.5 * 12) / 2500, 10);
  });

  it("DVF : pas de repli au département sur la carte (moins de 5 ventes = pas de couleur)", () => {
    const e = etatCommune({ code: "01999", nom: "Petite", type: "appartement", budget: 150_000, dvf });
    expect(e.reference).toBeNull();
    expect(e.surface).toBeNull();
    expect(e.classe).toBe("sans");
    expect(e.rendementBrut).toBeNull();
    expect(e.loyer).toBeNull();
  });

  it("budget nul : repère affiché, mais pas de surface", () => {
    const e = etatCommune({ code: "01001", nom: "Ville-Test", type: "appartement", budget: 0, dvf });
    expect(e.reference?.prixM2).toBe(2500);
    expect(e.surface).toBeNull();
  });

  it("Alsace-Moselle : commune publiée = fine, sinon secteur puis département = estimée (hachures)", () => {
    const commune = etatCommune({ code: "68002", nom: "Avec-Chiffre", type: "appartement", budget: 100_000, notaires });
    expect(commune.estimee).toBe(false);
    expect(commune.surface).toBe(40);
    const secteur = etatCommune({ code: "68999", nom: "Membre", type: "appartement", budget: 105_000, notaires });
    expect(secteur.estimee).toBe(true);
    expect(secteur.reference?.niveau).toBe("secteur");
    expect(secteur.surface).toBe(50);
    const dep = etatCommune({ code: "68500", nom: "Autre", type: "appartement", budget: 90_000, notaires });
    expect(dep.reference?.niveau).toBe("departement");
    expect(dep.estimee).toBe(true);
    expect(dep.surface).toBe(50);
  });

  it("Alsace-Moselle : pas de repère au m² pour les maisons", () => {
    const e = etatCommune({ code: "68002", nom: "Avec-Chiffre", type: "maison", budget: 100_000, notaires });
    expect(e.classe).toBe("sans");
    expect(e.estimee).toBe(false);
  });

  it("vraie Eurométropole de Strasbourg : Illkirch prend le repère du secteur", () => {
    const e = etatCommune({ code: "67218", nom: "Illkirch-Graffenstaden", type: "appartement", budget: 136_500 });
    expect(e.reference).toMatchObject({ niveau: "secteur", prixM2: 2730, hypothese: true });
    expect(e.surface).toBe(50);
  });
});

it("loyer au m² affiché avec deux décimales", () => {
  expect(formatEurosM2(12.5).replace(/\s/g, " ")).toBe("12,50 €/m²");
});

describe("etatsCommunes et meilleuresCommunes", () => {
  const communes = [
    { c: "01001", n: "Ville-Test" },
    { c: "01002", n: "Saint-Essai" },
    { c: "01003", n: "Pas-Cher" },
    { c: "01999", n: "Petite" },
  ];
  const etats = etatsCommunes(communes, { type: "appartement", budget: 120_000, dvf, loyers });

  it("un état par commune, dans l'ordre du fichier", () => {
    expect(etats.map((e) => e.code)).toEqual(["01001", "01002", "01003", "01999"]);
    expect(etats.map((e) => e.classe)).toEqual(["moyen", "petit", "grand", "sans"]);
  });

  it("classement par surface décroissante, sans les communes sans repère", () => {
    expect(meilleuresCommunes(etats, 2, 0).map((e) => e.nom)).toEqual(["Pas-Cher", "Ville-Test"]);
    expect(meilleuresCommunes(etats, 10, 0)).toHaveLength(3);
  });

  it("par défaut, les médianes sur moins de 20 ventes sont écartées du classement ; les repères des notaires restent", () => {
    expect(meilleuresCommunes(etats, 10).map((e) => e.nom)).toEqual(["Ville-Test"]);
    const alsace = etatsCommunes(
      [
        { c: "68002", n: "Avec-Chiffre" },
        { c: "68999", n: "Membre" },
        { c: "68500", n: "Autre" },
      ],
      { type: "appartement", budget: 100_000, notaires },
    );
    // les communes au repère du secteur ou du département ne sont pas classées
    expect(meilleuresCommunes(alsace, 5).map((e) => e.nom)).toEqual(["Avec-Chiffre"]);
  });
});

describe("fichiers générés par les scripts", () => {
  const contours = JSON.parse(readFileSync("public/data/communes/contours/69.json", "utf8"));
  const loyers69 = JSON.parse(readFileSync("public/data/communes/loyers/69.json", "utf8")) as FichierLoyers;

  it("Rhône : Lyon dessinée par arrondissement, pas en ville entière", () => {
    const codes = contours.communes.map((c: { c: string }) => c.c);
    expect(codes).toContain("69383");
    expect(codes).not.toContain("69123");
    expect(contours.largeur).toBeLessThanOrEqual(1000);
    expect(contours.communes[0].d).toMatch(/^M\d+ \d+l/);
  });

  it("carte des loyers : source ANIL obligatoire et indicateur par arrondissement", () => {
    expect(loyers69.source).toBe("Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin");
    expect(loyers69.communes["69383"].appartement?.niveau).toBe("commune");
  });

  it("Alsace : tous les fichiers de contours et de loyers existent, aucun fichier de prix (chiffres des notaires jamais recopiés)", () => {
    for (const dep of ["57", "67", "68"]) {
      expect(() => readFileSync(`public/data/communes/contours/${dep}.json`)).not.toThrow();
      expect(() => readFileSync(`public/data/communes/loyers/${dep}.json`)).not.toThrow();
      expect(() => readFileSync(`public/data/communes/prix/${dep}.json`)).toThrow();
    }
  });
});
