import { describe, expect, it } from "vitest";
import { sourcesBaremes } from "@/lib/calcul";

describe("sourcesBaremes : la liste de la page « comment on calcule »", () => {
  it("parcourt tout le fichier : chaque entrée avec une source, sa date et son statut", () => {
    const s = sourcesBaremes();
    expect(s.length).toBeGreaterThan(20);
    const hcsf = s.find((x) => x.chemin === "Credit › Taux endettement max")!;
    expect(hcsf.source).toMatch(/HCSF/);
    expect(hcsf.verifieLe).toBe("2026-12-11");
    expect(hcsf.aVerifier).toBe(false);
    expect(hcsf.url).toMatch(/^https:/);
    const assurance = s.find((x) => x.chemin === "Credit › Taux assurance annuel")!;
    expect(assurance.aVerifier).toBe(false);
    expect(assurance.hypothese).toBe(true);
    expect(hcsf.hypothese).toBe(false);
    const bailleur = s.find((x) => x.chemin === "Fiscalite locative › Statut bailleur prive")!;
    expect(bailleur.aVerifier).toBe(true);
    // pas d'entrée pour la racine
    expect(s.every((x) => x.chemin.length > 0)).toBe(true);
  });

  it("date, statut et lien hérités du parent quand l'entrée ne les donne pas", () => {
    const s = sourcesBaremes({
      source: "racine ignorée",
      bloc: {
        verifie_le: "2026-01-01",
        a_verifier: true,
        hypothese: true,
        url: "https://exemple.test",
        sous_entree: { source: "Source A", liste: [1, 2] },
        autre: { source: "Source B", a_verifier: false, hypothese: false, verifie_le: "2026-02-02" },
      },
      sans_rien: { source: "Source C" },
      choix: { source: "Hypothèse Seuil (maquette)" },
    });
    expect(s).toEqual([
      { chemin: "Bloc › Sous entree", source: "Source A", url: "https://exemple.test", verifieLe: "2026-01-01", aVerifier: true, hypothese: true },
      { chemin: "Bloc › Autre", source: "Source B", url: "https://exemple.test", verifieLe: "2026-02-02", aVerifier: false, hypothese: false },
      { chemin: "Sans rien", source: "Source C", url: undefined, verifieLe: undefined, aVerifier: false, hypothese: false },
      { chemin: "Choix", source: "Hypothèse Seuil (maquette)", url: undefined, verifieLe: undefined, aVerifier: false, hypothese: true },
    ]);
  });
});
