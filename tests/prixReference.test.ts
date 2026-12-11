import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { departementDe, interdictionLocation, prixReference, trouverCommune, verdictPrix, type DonneesAlsace, type FichierDvf } from "@/lib/calcul";

const dvf69 = JSON.parse(readFileSync("public/data/communes/prix/69.json", "utf8")) as FichierDvf;

/** Petit jeu de données inventé pour tester les règles, indépendant des vrais chiffres. */
const dvfTest: FichierDvf = {
  departement: "01",
  source: "DVF test",
  url: "https://exemple.test",
  periode: { debut: "2023-01-02", fin: "2025-12-31" },
  departement_entier: { appartement: { prixM2: 2000, ventes: 900 }, maison: null },
  communes: {
    "01001": { nom: "Ville-Test", cp: ["01000"], appartement: { prixM2: 2500, ventes: 40 }, maison: null },
    "01002": { nom: "Saint-Essai", cp: ["01100"], appartement: null, maison: { prixM2: 1800, ventes: 6 } },
  },
};
const notairesTest: DonneesAlsace = {
  zones: [
    { code: "68", nom: "Haut-Rhin", niveau: "departement", appartement_ancien_m2: 1800, periode: "2024", source: "Notaires test" },
    { code: "SECT", nom: "Secteur test", niveau: "intercommunalite", parent: "68", membres: ["68999"], appartement_ancien_m2: 2100, periode: "2024" },
    { code: "68001", nom: "Sans-Chiffre", niveau: "commune", parent: "SECT", cp: ["68001"], appartement_ancien_m2: null },
    { code: "68002", nom: "Avec-Chiffre", niveau: "commune", parent: "68", cp: ["68002"], appartement_ancien_m2: 2500, periode: "2024" },
    { code: "57", nom: "Moselle", niveau: "departement", appartement_ancien_m2: null },
  ],
};

describe("prixReference : DVF (hors 57, 67, 68)", () => {
  it("commune avec assez de ventes : niveau commune, précision fine", () => {
    expect(prixReference("01001", "appartement", { dvf: dvfTest })).toEqual({
      prixM2: 2500,
      ventes: 40,
      niveau: "commune",
      precision: "fine",
      zone: "Ville-Test",
      source: "DVF test",
      url: "https://exemple.test",
      periode: "ventes de janvier 2023 à décembre 2025",
      hypothese: false,
    });
  });

  it("pas de médiane dans la commune (moins de 5 ventes) : repli sur le département, précision moyenne", () => {
    const r = prixReference("01002", "appartement", { dvf: dvfTest });
    expect(r).toMatchObject({ prixM2: 2000, niveau: "departement", precision: "moyenne", zone: "département 01" });
    expect(prixReference("01999", "appartement", { dvf: dvfTest })?.niveau).toBe("departement");
  });

  it("aucun chiffre ni dans la commune ni dans le département : null", () => {
    expect(prixReference("01001", "maison", { dvf: dvfTest })).toBeNull();
  });

  it("département non chargé : null (l'écran demande le prix de référence)", () => {
    expect(prixReference("33063", "appartement", { dvf: dvfTest })).toBeNull();
    expect(prixReference("33063", "appartement")).toBeNull();
  });

  it("Lyon : vrais chiffres DVF 2023-2025, par arrondissement et pour la ville entière", () => {
    const l3 = prixReference("69383", "appartement", { dvf: dvf69 })!;
    expect(l3).toMatchObject({ niveau: "commune", precision: "fine", zone: "Lyon 3e Arrondissement", hypothese: false });
    expect(l3.prixM2).toBeGreaterThan(3000);
    expect(l3.ventes).toBeGreaterThanOrEqual(5);
    expect(prixReference("69123", "appartement", { dvf: dvf69 })?.zone).toBe("Lyon");
  });

  it("aucune médiane publiée sous 5 ventes dans le fichier agrégé", () => {
    for (const c of Object.values(dvf69.communes))
      for (const t of [c.appartement, c.maison]) if (t) expect(t.ventes).toBeGreaterThanOrEqual(5);
  });
});

describe("prixReference : notaires (57, 67, 68), ordre de repli", () => {
  it("1. la commune a son chiffre", () => {
    expect(prixReference("68002", "appartement", { notaires: notairesTest })).toMatchObject({
      prixM2: 2500, niveau: "commune", precision: "fine", hypothese: true, zone: "Avec-Chiffre",
    });
  });
  it("2. sinon le secteur qui la contient (par son parent ou par la liste des membres)", () => {
    expect(prixReference("68001", "appartement", { notaires: notairesTest })).toMatchObject({ prixM2: 2100, niveau: "secteur", precision: "moyenne" });
    expect(prixReference("68999", "appartement", { notaires: notairesTest })).toMatchObject({ prixM2: 2100, niveau: "secteur" });
  });
  it("3. sinon le département", () => {
    expect(prixReference("68500", "appartement", { notaires: notairesTest })).toMatchObject({ prixM2: 1800, niveau: "departement", zone: "Haut-Rhin" });
    expect(prixReference("68", "appartement", { notaires: notairesTest })?.niveau).toBe("departement");
  });
  it("département sans chiffre, ou maison (pas de prix au m² publié) : null", () => {
    expect(prixReference("57100", "appartement", { notaires: notairesTest })).toBeNull();
    expect(prixReference("68002", "maison", { notaires: notairesTest })).toBeNull();
  });
  it("un chiffre DVF ne s'applique jamais en Alsace-Moselle", () => {
    expect(prixReference("68002", "appartement", { dvf: { ...dvfTest, departement: "68" }, notaires: notairesTest })?.hypothese).toBe(true);
  });
  it("Colmar : chiffre des notaires (année 2024), présenté comme une hypothèse", () => {
    const r = prixReference("68066", "appartement")!;
    expect(r).toMatchObject({ prixM2: 2190, niveau: "commune", hypothese: true, zone: "Colmar", periode: "1er janvier au 31 décembre 2024" });
    expect(r.source).toMatch(/Notaires Alsace Moselle/);
    // une autre commune du Haut-Rhin, sans chiffre publié : département
    expect(prixReference("68269", "appartement")).toMatchObject({ prixM2: 1810, niveau: "departement", precision: "moyenne" });
  });
});

describe("Retrouver la commune d'une annonce", () => {
  it("département d'un code", () => {
    expect(["69003", "68000", "97411", "20000", "20200", "2A004"].map(departementDe)).toEqual(["69", "68", "974", "2A", "2B", "2A"]);
  });
  it("code postal DVF : l'arrondissement plutôt que la ville entière", () => {
    expect(trouverCommune({ codePostal: "69003", ville: "Lyon" }, { dvf: dvf69 })).toEqual({ code: "69383", nom: "Lyon 3e Arrondissement", departement: "69" });
    expect(trouverCommune({ codePostal: "01100" }, { dvf: dvfTest })?.code).toBe("01002");
  });
  it("code postal partagé : la commune nommée", () => {
    const dvf = { ...dvfTest, communes: { ...dvfTest.communes, "01003": { nom: "Autre", cp: ["01000"], appartement: null, maison: null } } };
    expect(trouverCommune({ codePostal: "01000", ville: "Autre" }, { dvf })?.code).toBe("01003");
  });
  it("code postal d'Alsace-Moselle : la commune publiée, sinon le département", () => {
    expect(trouverCommune({ codePostal: "68000" })).toEqual({ code: "68066", nom: "Colmar", departement: "68" });
    expect(trouverCommune({ codePostal: "68500", ville: "Guebwiller" })).toEqual({ code: "68", nom: "Guebwiller", departement: "68" });
    expect(trouverCommune({ codePostal: "67600" })).toEqual({ code: "67", nom: "Bas-Rhin", departement: "67" });
  });
  it("code postal absent du département chargé : le département", () => {
    expect(trouverCommune({ codePostal: "01999" }, { dvf: dvfTest })).toEqual({ code: "01", nom: "département 01", departement: "01" });
  });
  it("zone des notaires sans période ni source renseignées", () => {
    const n: DonneesAlsace = { zones: [{ code: "67", nom: "Bas-Rhin", niveau: "departement", appartement_ancien_m2: 2800 }] };
    expect(prixReference("67100", "appartement", { notaires: n })).toMatchObject({ periode: "", source: "Notaires de France – Notaires Alsace Moselle" });
  });
  it("code postal d'un département pas encore chargé : le département seul", () => {
    expect(trouverCommune({ codePostal: "33000", ville: "Bordeaux" })).toEqual({ code: "33", nom: "Bordeaux", departement: "33" });
    expect(trouverCommune({ codePostal: "33000" })?.nom).toBe("département 33");
  });
  it("nom seul : communes connues (notaires, puis DVF chargé), accents et « St » tolérés", () => {
    expect(trouverCommune({ ville: "colmar" })?.code).toBe("68066");
    expect(trouverCommune({ ville: "St-Priest" }, { dvf: dvf69 })?.code).toBe("69290");
    expect(trouverCommune({ ville: "Inconnue" }, { dvf: dvf69 })).toBeNull();
    expect(trouverCommune({ ville: "Inconnue" })).toBeNull();
    expect(trouverCommune({})).toBeNull();
  });
});

describe("Verdict sur le prix d'une annonce", () => {
  it("±5 % autour de la médiane avec un repère de commune", () => {
    const v = verdictPrix({ prix: 152_000, surface: 48, repereM2: 3050, precision: "fine" });
    expect(v.prixM2).toBeCloseTo(3166.67, 2);
    expect(v.ecart).toBeCloseTo(152_000 / 48 / 3050 - 1, 12);
    expect(v.verdict).toBe("au-prix");
    expect(v.marge).toBeCloseTo(152_000 - 3050 * 48, 9);
    expect(verdictPrix({ prix: 160_000, surface: 48, repereM2: 3050, precision: "fine" }).verdict).toBe("trop-cher");
    expect(verdictPrix({ prix: 135_000, surface: 48, repereM2: 3050, precision: "fine" })).toMatchObject({ verdict: "bonne-affaire", marge: 0 });
  });
  it("±10 % quand le repère est moins précis (secteur ou département)", () => {
    expect(verdictPrix({ prix: 160_000, surface: 48, repereM2: 3050, precision: "moyenne" })).toMatchObject({ verdict: "au-prix", tolerance: 0.1 });
    expect(verdictPrix({ prix: 170_000, surface: 48, repereM2: 3050, precision: "moyenne" }).verdict).toBe("trop-cher");
  });
  it("surface ou repère manquant : refusé (l'écran les demande)", () => {
    expect(() => verdictPrix({ prix: 1, surface: 0, repereM2: 3000, precision: "fine" })).toThrow(RangeError);
    expect(() => verdictPrix({ prix: 1, surface: 40, repereM2: 0, precision: "fine" })).toThrow(RangeError);
  });
  it("calendrier DPE de baremes.json", () => {
    expect(["G", "f", "E", "D", null].map((d) => interdictionLocation(d))).toEqual(["2025-01-01", "2028-01-01", "2034-01-01", null, null]);
  });
});
