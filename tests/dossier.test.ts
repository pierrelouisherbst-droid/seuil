import { afterAll, describe, expect, it } from "vitest";
import { baremes } from "@/lib/calcul";
import { construireDossier, texteStory } from "@/lib/partage/dossier";
import { ETAT_DEFAUT } from "@/lib/partage/etat";
import { avecAssuranceCasDeTest } from "./hypothesesCasDeTest";

const espaces = (s: string) => s.replace(/[  ]/g, " ");
const valeur = (d: ReturnType<typeof construireDossier>, section: string, libelle: string) =>
  espaces(d.sections.find((s) => s.titre === section)!.lignes.find((l) => l.libelle === libelle)!.valeur);
const date = new Date("2026-12-11T10:00:00");
const url = "https://seuil.vercel.app/resultat/";

describe("dossier pour la banque", () => {
  const retablir = avecAssuranceCasDeTest();
  afterAll(retablir);
  const d = construireDossier(ETAT_DEFAUT, { date, url });

  it("en-tête, lien de la simulation, mention et date des barèmes", () => {
    expect(d.titre).toBe("Mon projet d'achat immobilier");
    expect(d.date).toBe("11 décembre 2026");
    expect(d.lien).toBe(url);
    expect(d.mention).toBe("Simulation indicative, ce n'est pas un conseil en investissement.");
    expect(d.sources.join(" ")).toContain(baremes.majGlobale);
  });

  it("cas-de-test.md : 155 000 € de bien, 153 500 € à emprunter sur 25 ans", () => {
    expect(valeur(d, "Mon projet", "Prix du bien")).toBe("155 000 €");
    expect(valeur(d, "Mon projet", "Montant à emprunter")).toBe("153 500 €");
    expect(valeur(d, "Mon projet", "Durée")).toBe("25 ans");
    expect(valeur(d, "Ma situation", "Revenus nets du foyer")).toBe("2 400 € par mois");
    expect(valeur(d, "Ma situation", "Apport")).toBe("15 000 €");
    expect(valeur(d, "Ma situation", "Contrat")).toBe("CDI confirmé ou fonctionnaire");
    // mensualité au maximum : 35 % des revenus
    expect(valeur(d, "Mon projet", "Part des revenus en crédits")).toBe("35,0 %");
  });

  it("pas de section locatif pour une résidence principale ; pièces usuelles du barème", () => {
    expect(d.sections.map((s) => s.titre)).toEqual(["Ma situation", "Mon projet", "Ma préparation (barème pédagogique Seuil)"]);
    expect(d.pieces).toEqual(baremes.dossierBanque.pieces);
  });

  it("score : barème pédagogique, avec la phrase qui le dit", () => {
    const prep = d.sections[2];
    expect(prep.lignes[0].libelle).toBe("Score Seuil");
    expect(prep.lignes[0].valeur).toMatch(/^\d+ \/ 100 · /);
    expect(prep.note).toContain("pas une décision de banque");
    expect(prep.lignes).toHaveLength(7);
  });

  it("à deux, avec un crédit en cours et une annonce trop chère : tout est dit franchement", () => {
    const e = { ...ETAT_DEFAUT, duo: true, credits: 200, typeCredit: "etudiant_auto", prixAnnonce: 400_000, objectif: "loc" as const };
    const x = construireDossier(e, { date, url });
    expect(valeur(x, "Ma situation", "Revenus nets du foyer")).toBe("4 400 € par mois, à deux");
    expect(valeur(x, "Ma situation", "Crédits en cours")).toBe("200 € par mois");
    expect(valeur(x, "Mon projet", "Prix du bien")).toBe("400 000 €");
    const projet = x.sections.find((s) => s.titre === "Mon projet")!;
    expect(projet.note).toMatch(/au-dessus de la règle des 35 %/);
    expect(x.sections.map((s) => s.titre)).toContain("Si je le loue");
    expect(valeur(x, "Si je le loue", "Loyer attendu")).toBe("650 € par mois");
    expect(x.pieces).toContain(baremes.dossierBanque.pieceLocatif);
  });

  it("annonce finançable : pas d'avertissement ; bien neuf indiqué", () => {
    const x = construireDossier({ ...ETAT_DEFAUT, prixAnnonce: 120_000, bien: "neuf" }, { date, url });
    expect(x.sections[1].note).toBeUndefined();
    expect(valeur(x, "Mon projet", "Bien")).toBe("Neuf, résidence principale");
  });

  it("rien à emprunter : le dossier le dit", () => {
    const x = construireDossier({ ...ETAT_DEFAUT, revenus: 2000, credits: 800 }, { date, url });
    expect(x.sections[1].note).toMatch(/rien à emprunter/);
  });
});

describe("visuel story", () => {
  it("le texte du visuel reprend le budget arrondi au millier", () => {
    expect(espaces(texteStory(155_000))).toBe("Je peux acheter un bien à 155 000 €");
  });
});
