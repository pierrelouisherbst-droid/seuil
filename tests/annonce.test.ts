import { describe, expect, it } from "vitest";
import { extraireAnnonce } from "@/lib/annonce/extraire";
import { ANNONCES } from "./annonces/annonces";

describe("Extraction des annonces types", () => {
  for (const a of ANNONCES) {
    it(a.nom, () => {
      const r = extraireAnnonce(a.texte);
      const obtenu = Object.fromEntries(Object.keys(a.attendu).map((k) => [k, r[k as keyof typeof r]?.valeur ?? null]));
      expect(obtenu).toEqual(a.attendu);
    });
  }
});

describe("Cas limites de l'extraction", () => {
  const x = extraireAnnonce;
  it("charges sans période : interprétées et signalées « à vérifier »", () => {
    expect(x("Charges : 95 €. Prix 150 000 €").chargesAnnuelles).toMatchObject({ valeur: 1140, aVerifier: true });
    expect(x("Charges : 1 200 €. Prix 150 000 €").chargesAnnuelles).toMatchObject({ valeur: 1200, aVerifier: true });
    expect(x("Charges mensuelles : 80 €").chargesAnnuelles?.valeur).toBe(960);
    expect(x("Charges : 95 €/mois").chargesAnnuelles?.aVerifier).toBeUndefined();
  });
  it("un montant après un libellé mais dans une autre phrase ne compte pas", () => {
    expect(x("Charges : voir avec le syndic. 150 000 €").chargesAnnuelles).toBeNull();
    expect(x("Charges comprises. Loyer 600 €").chargesAnnuelles).toBeNull();
  });
  it("taxe foncière donnée par mois", () => {
    expect(x("Taxe foncière : 80 € par mois").taxeFonciere?.valeur).toBe(960);
  });
  it("un seul candidat de prix, et rien sous 10 000 €", () => {
    expect(x("Appartement 30 m², 9 500 €").prix).toBeNull();
    expect(x("Prix 99 000 €").prix?.valeur).toBe(99_000);
    expect(x("Estimé 150 000 €, vendu 160 000 €").prix?.valeur).toBe(160_000);
  });
  it("code postal : pas un montant", () => {
    expect(x("Prix : 75000 euros").codePostal).toBeNull();
    expect(x("Prix : 75000. Paris").codePostal).toBeNull();
  });
  it("noms de ville composés, et mots qui ne sont pas des villes", () => {
    expect(x("Maison à Saint-Didier-au-Mont-d'Or 69370").ville?.valeur).toBe("Saint-Didier-au-Mont-d'Or");
    expect(x("Bel appartement Charbonnières les Bains 69260").ville?.valeur).toBe("Charbonnières les Bains");
    expect(x("Appartement t3 lyon 69003").ville?.valeur).toBe("Lyon");
    expect(x("Studio proche centre.").ville).toBeNull();
    expect(x("Belle vue. Appartement").ville).toBeNull();
  });
  it("type : le premier mot trouvé l'emporte ; maison : pas d'étage", () => {
    expect(x("Maison de ville au 2e étage d'un appartement").type?.valeur).toBe("maison");
    expect(x("Maison de ville, 2e étage").etage).toBeNull();
    expect(x("Appartement dans une maison de maître").type?.valeur).toBe("appartement");
    expect(x("Au rez-de-chaussée, 40 m²").type).toBeNull();
    expect(x("Au 2e étage, 40 m²").type?.valeur).toBe("appartement");
  });
  it("« remis à neuf » ne veut pas dire neuf", () => {
    expect(x("Appartement entièrement remis à neuf").etat).toBeNull();
    expect(x("Appartement ancien remis à neuf").etat?.valeur).toBe("ancien");
  });
  it("chaque champ trouvé garde l'extrait d'où il vient", () => {
    expect(x("Une ligne\nPrix : 152 000 € FAI\nautre").prix?.extrait).toBe("152 000 € FAI");
  });
});
