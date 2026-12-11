import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ETAT_DEFAUT, MOIS_EPARGNE, decoderEtat, encoderEtat, type EtatSimulation } from "@/lib/partage/etat";
import { financerPrix, projetLocatif, simuler } from "@/lib/partage/simulation";
import { projectionLocative, baremes } from "@/lib/calcul";
import { ASSURANCE_CAS_DE_TEST, avecAssuranceCasDeTest } from "./hypothesesCasDeTest";

describe("État dans l'adresse", () => {
  it("l'état par défaut donne une adresse vide, et inversement", () => {
    expect(encoderEtat(ETAT_DEFAUT)).toBe("");
    expect(decoderEtat("")).toEqual(ETAT_DEFAUT);
  });

  it("aller-retour : ce qu'on encode revient à l'identique", () => {
    const e: EtatSimulation = {
      ...ETAT_DEFAUT,
      objectif: "loc",
      duo: true,
      revenus: 2600,
      revenus2: 1800,
      credits: 150,
      apport: 22_000,
      duree: 20,
      profil: "fragile",
      bien: "neuf",
      primo: false,
      loyer: 720,
      taxeFonciere: 1000,
      copropriete: 450,
      assurancePno: 120,
      part: 60,
      tmi: 30,
      regime: "bailleur",
      niveau: "tres_social",
      mobilier: 7500,
      enveloppe: "assurance-vie",
      loyerActuel: 780,
      prixVise: 210_000,
      epargneMensuelle: 450,
      contrat: "essai",
      decouvert: "parfois",
      typeCredit: "conso",
      moisEpargne: 3,
      prixAnnonce: 152_000,
      departement: "2A",
      communeCarte: "2A004",
      typeCarte: "maison",
    };
    const url = encoderEtat(e);
    expect(url.startsWith("?")).toBe(true);
    expect(decoderEtat(url.slice(1))).toEqual(e);
  });

  it("un lien abîmé ou bricolé retombe sur des valeurs sûres", () => {
    const e = decoderEtat("r=abc&c=-500&a=99999999&n=30&p=riche&b=chateau&o=x&pt=3&l=");
    expect(e.revenus).toBe(ETAT_DEFAUT.revenus);
    expect(e.credits).toBe(0);
    expect(e.apport).toBe(80_000);
    expect(e.duree).toBe(ETAT_DEFAUT.duree);
    expect(e.profil).toBe(ETAT_DEFAUT.profil);
    expect(e.bien).toBe(ETAT_DEFAUT.bien);
    expect(e.objectif).toBe(ETAT_DEFAUT.objectif);
    expect(e.part).toBe(10);
    expect(e.loyer).toBe(ETAT_DEFAUT.loyer);
    const carte = decoderEtat("dp=99999&cm=lyon&tl=chateau");
    expect([carte.departement, carte.communeCarte, carte.typeCarte]).toEqual(["", "", "appartement"]);
    expect(decoderEtat("dp=971&cm=69383").departement).toBe("971");
    const f = decoderEtat("t=25&f=sci&e=livret&m=1000000&nv=luxe");
    expect(f.niveau).toBe("intermediaire");
    expect(f.tmi).toBe(ETAT_DEFAUT.tmi);
    expect(f.regime).toBe("avant");
    expect(f.enveloppe).toBe("compte-titres");
    expect(f.mobilier).toBe(20_000);
    const g = decoderEtat("ct=rentier&dc=x&tc=y&me=4&pv=10");
    expect([g.contrat, g.decouvert, g.typeCredit, g.moisEpargne, g.prixVise]).toEqual(["cdi", "jamais", "aucun", 0, 80_000]);
    expect(MOIS_EPARGNE).toEqual([0, 1, 3, 6]);
  });

  it("fiscalité : tranches et valeurs par défaut viennent des barèmes", () => {
    expect(decoderEtat("t=41").tmi).toBe(41);
    expect(ETAT_DEFAUT.mobilier).toBe(baremes.fiscalite.amortissement.mobilierDefaut);
    expect(ETAT_DEFAUT.loyerActuel).toBe(baremes.loyerActuelDefaut);
  });

  it("accepte aussi un objet URLSearchParams (ce que donne le navigateur)", () => {
    expect(decoderEtat(new URLSearchParams("d=1&r=3000")).revenus).toBe(3000);
  });

  it("arrondit au pas du curseur", () => {
    expect(decoderEtat("r=2433").revenus).toBe(2450);
  });
});

describe("Assurance emprunteur par défaut", () => {
  it("0,15 % par an : tu empruntes plus qu'avec les 0,30 % de cas-de-test.md, pour la même mensualité", () => {
    expect(baremes.tauxAssuranceAnnuel).toBeLessThan(ASSURANCE_CAS_DE_TEST);
    const avecDefaut = simuler(ETAT_DEFAUT);
    const retablir = avecAssuranceCasDeTest();
    const avecCasDeTest = simuler(ETAT_DEFAUT);
    retablir();
    expect(avecDefaut.mensualite).toBeCloseTo(avecCasDeTest.mensualite, 9);
    expect(avecDefaut.credit.capital).toBeGreaterThan(avecCasDeTest.credit.capital);
  });
});

describe("Simulation complète depuis l'état", () => {
  let retablir: () => void;
  beforeAll(() => {
    retablir = avecAssuranceCasDeTest();
  });
  afterAll(() => retablir());

  it("l'état par défaut retrouve la première ligne de cas-de-test.md", () => {
    const s = simuler(ETAT_DEFAUT);
    expect(Math.abs(s.credit.capital - 153_472)).toBeLessThan(1);
    expect(Math.abs(s.prix.prix - 155_291)).toBeLessThan(1);
    expect(Math.abs(s.mensualite - 840)).toBeLessThan(1e-9);
  });

  it("le bien locatif par défaut retrouve la projection centrale de cas-de-test.md", () => {
    const s = simuler(ETAT_DEFAUT);
    const p = projectionLocative(projetLocatif(ETAT_DEFAUT, s), baremes.scenarios.central);
    expect(Math.abs(p.effortAnnuel - 4580)).toBeLessThan(1);
    expect(Math.abs(p.gainNet(10) - 9_972)).toBeLessThan(1);
  });

  it("bien d'une annonce : le prêt couvre prix + frais − apport, et retrouve le prix par la formule inverse", () => {
    const e = { ...ETAT_DEFAUT, prixAnnonce: 152_000 };
    const s = simuler(e);
    const f = financerPrix(e, s, 152_000);
    // prixBienPossible(capital, apport) doit redonner 152 000 €
    expect((f.capital + e.apport - f.garantie) / (1 + baremes.fraisNotaire.ancien)).toBeCloseTo(152_000, 6);
    expect(f.depasse).toBe(false);
    expect(financerPrix(e, s, 300_000).depasse).toBe(true);
    expect(financerPrix({ ...e, apport: 80_000 }, s, 50_000).capital).toBe(0);
    const p = projetLocatif(e, s);
    expect(p.prix).toBe(152_000);
    expect(p.credit.capital).toBeCloseTo(f.capital, 9);
  });

  it("à deux, les revenus s'additionnent", () => {
    const seul = simuler(ETAT_DEFAUT);
    const deux = simuler({ ...ETAT_DEFAUT, duo: true });
    expect(deux.credit.mensualiteMax).toBe(seul.credit.mensualiteMax + ETAT_DEFAUT.revenus2 * baremes.tauxEndettementMax);
  });
});
