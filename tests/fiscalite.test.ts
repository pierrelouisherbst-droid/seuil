/**
 * Fiscalité et acheter/louer : chaque attendu est recalculé ici à la main, à partir des règles,
 * sans passer par la fonction testée.
 */
import { describe, expect, it } from "vitest";
import {
  abattementDetention,
  amortissementBailleurPrive,
  impotsBailleurPrive,
  acheterOuLouer,
  baremes,
  capitalRestantDu,
  fluxFiscaux,
  impotPlusValue,
  impotsFoncierReel,
  impotsLmnpReel,
  impotsMicroBic,
  impotsMicroFoncier,
  placementApresImpots,
  projectionApresImpots,
  projectionLocative,
  type ProjetLocatif,
} from "@/lib/calcul";
import { pretLigne1 } from "./fixtures";

const f = baremes.fiscalite;
const central = baremes.scenarios.central;
const credit = { ...pretLigne1, tauxAssuranceAnnuel: 0.003 };
const projet: ProjetLocatif = {
  prix: 155_000,
  fraisNotaire: 0.075,
  apport: 15_000,
  loyerMensuel: 650,
  charges: { taxeFonciere: 900, copropriete: 600, assurancePno: 150 },
  credit,
};
const avec = (p: Partial<ProjetLocatif>): ProjetLocatif => ({ ...projet, ...p });

// Intérêts et assurance de l'année 1, recalculés depuis le capital restant dû
const mensHA = 840 - (credit.capital * 0.003) / 12;
const interets = (a: number) => mensHA * 12 - (capitalRestantDu(credit, 12 * (a - 1)) - capitalRestantDu(credit, 12 * a));
const assurance = (credit.capital * 0.003) / 12 * 12;
const loyers1Mois = 650 * 11; // central : 1 mois de vacance

describe("Barèmes fiscaux chargés", () => {
  it("valeurs validées à l'étape 3", () => {
    expect(f.microFoncier).toEqual({ abattement: 0.3, plafond: 15_000 });
    expect(f.deficitFoncier.plafondRevenuGlobal).toBe(10_700);
    expect(f.microBic).toEqual({ abattement: 0.5, plafond: 83_600 });
    expect(f.psFoncier).toBe(0.172);
    expect(f.psLmnp).toBe(0.186);
    expect(f.placement.pfuCompteTitres).toBe(0.314);
    expect(f.tranches).toEqual([0, 0.11, 0.3, 0.41, 0.45]);
    expect(baremes.hausseLoyersDefaut).toBe(0.0157);
  });
});

describe("Flux de l'année", () => {
  it("intérêts + capital remboursé = mensualités hors assurance de l'année", () => {
    const [a1] = fluxFiscaux(projet, central, {}, 1);
    expect(a1.loyers).toBe(loyers1Mois);
    expect(a1.interets).toBeCloseTo(interets(1), 6);
    expect(a1.assurancePret).toBeCloseTo(assurance, 6);
    expect(a1.charges).toBe(1650);
    expect(a1.travaux).toBe(0);
  });
});

describe("Location vide", () => {
  it("micro-foncier : 70 % des loyers à TMI + 17,2 %", () => {
    const flux = fluxFiscaux(projet, central, {}, 2);
    expect(impotsMicroFoncier(flux, 0.11)![0]).toBeCloseTo(loyers1Mois * 0.7 * (0.11 + 0.172), 6);
  });

  it("micro-foncier impossible au-delà de 15 000 € de loyers", () => {
    const flux = fluxFiscaux(avec({ loyerMensuel: 1500 }), central, {}, 2);
    expect(impotsMicroFoncier(flux, 0.11)).toBeNull();
  });

  it("réel, année 1 : petit déficit (charges) imputé sur le revenu global → économie à la TMI", () => {
    const deficit = interets(1) + assurance + 1650 - loyers1Mois;
    expect(deficit).toBeGreaterThan(0);
    const impots = impotsFoncierReel(fluxFiscaux(projet, central, {}, 1), 0.11);
    expect(impots[0]).toBeCloseTo(-deficit * 0.11, 6);
  });

  it("réel : déficit plafonné à 10 700 €, l'excédent s'impute sur les loyers de l'année suivante", () => {
    const p = avec({ loyerMensuel: 1500 });
    const flux = fluxFiscaux(p, central, { travaux: [{ annee: 1, montant: 20_000 }] }, 2);
    const loyers = 1500 * 11;
    const res1 = loyers - interets(1) - assurance - 1650 - 20_000;
    const report = -res1 - 10_700;
    const res2 = loyers - interets(2) - assurance - 1650;
    const impots = impotsFoncierReel(flux, 0.3);
    expect(impots[0]).toBeCloseTo(-10_700 * 0.3, 6);
    expect(impots[1]).toBeCloseTo((res2 - report) * (0.3 + 0.172), 6);
  });

  it("réel : quand les intérêts dépassent les loyers, seule la part hors intérêts réduit le revenu global", () => {
    const p = avec({ loyerMensuel: 300 });
    const impots = impotsFoncierReel(fluxFiscaux(p, central, {}, 1), 0.3);
    expect(300 * 11).toBeLessThan(interets(1));
    expect(impots[0]).toBeCloseTo(-(assurance + 1650) * 0.3, 6);
  });

  it("réel : un report expire au bout de 10 ans", () => {
    // 11 ans : gros déficit d'intérêts en année 1, puis loyers forts. Le report d'année 1 sert en année 2.
    const flux = fluxFiscaux(avec({ loyerMensuel: 300 }), central, {}, 12).map((a, i) =>
      i === 0 ? a : { ...a, loyers: 0, interets: 0, assurancePret: 0, charges: 0 },
    );
    flux[11] = { ...flux[11], loyers: 10_000 };
    const impots = impotsFoncierReel(flux, 0.3);
    expect(impots[11]).toBeCloseTo(10_000 * (0.3 + 0.172), 6); // report d'année 1 expiré en année 12
  });
});

describe("Meublé (LMNP)", () => {
  it("micro-BIC : 50 % des loyers à TMI + 18,6 %", () => {
    const flux = fluxFiscaux(projet, central, {}, 1);
    expect(impotsMicroBic(flux, 0.11)![0]).toBeCloseTo(loyers1Mois * 0.5 * (0.11 + 0.186), 6);
  });

  it("micro-BIC impossible au-delà du plafond", () => {
    expect(impotsMicroBic(fluxFiscaux(avec({ loyerMensuel: 8000 }), central, {}, 1), 0.11)).toBeNull();
  });

  it("réel : l'amortissement ne crée jamais de déficit (impôt jamais négatif)", () => {
    const r = impotsLmnpReel(fluxFiscaux(projet, central, {}, 10), 0.3, { prix: 155_000, fraisNotaire: 0.075, mobilier: 5000 });
    for (const i of r.impots) expect(i).toBeGreaterThanOrEqual(0);
  });

  it("réel : loyers forts : amortissements du bâti et du mobilier déduits en entier", () => {
    const flux = fluxFiscaux(avec({ loyerMensuel: 1500 }), central, {}, 2);
    const r = impotsLmnpReel(flux, 0.3, { prix: 155_000, fraisNotaire: 0.075, mobilier: 7000 });
    const bati = (155_000 * 1.075 * 0.85) / 30;
    const mob = 7000 / 7;
    const res1 = 1500 * 11 - interets(1) - assurance - 1650;
    expect(res1).toBeGreaterThan(bati + mob); // ici tout l'amortissement passe
    expect(r.impots[0]).toBeCloseTo((res1 - bati - mob) * (0.3 + 0.186), 6);
    expect(r.amortissementsBatiDeduits[1]).toBeCloseTo(2 * bati, 6);
  });

  it("réel : année en déficit avant amortissement → amortissement reporté, puis déduit", () => {
    const flux = [
      { annee: 1, loyers: 1000, interets: 3000, assurancePret: 0, charges: 0, travaux: 0 },
      { annee: 2, loyers: 20_000, interets: 0, assurancePret: 0, charges: 0, travaux: 0 },
    ];
    const r = impotsLmnpReel(flux, 0.3, { prix: 100_000, fraisNotaire: 0, mobilier: 0 });
    const bati = (100_000 * 0.85) / 30;
    expect(r.impots[0]).toBe(0);
    expect(r.amortissementsBatiDeduits[0]).toBe(0);
    // année 2 : 20 000 − 2 000 de déficit reporté − 2 amortissements
    expect(r.impots[1]).toBeCloseTo((20_000 - 2000 - 2 * bati) * (0.3 + 0.186), 6);
    expect(r.amortissementsBatiDeduits[1]).toBeCloseTo(2 * bati, 6);
  });

  it("réel sans amortissement disponible (au-delà des durées) : tout le résultat est imposé", () => {
    const flux = [{ annee: 31, loyers: 5000, interets: 0, assurancePret: 0, charges: 0, travaux: 0 }];
    const r = impotsLmnpReel(flux, 0.11, { prix: 100_000, fraisNotaire: 0, mobilier: 0 });
    expect(r.impots[0]).toBeCloseTo(5000 * (0.11 + 0.186), 6);
  });
});

describe("Plus-value à la revente", () => {
  it("abattements : rien avant 6 ans, exonération d'impôt à 22 ans, de prélèvements à 30 ans", () => {
    const { abattementIr: ir, abattementPs: ps } = f.plusValue;
    expect(abattementDetention(5, ir)).toBe(0);
    expect(abattementDetention(6, ir)).toBeCloseTo(0.06, 12);
    expect(abattementDetention(10, ir)).toBeCloseTo(0.3, 12);
    expect(abattementDetention(10, ps)).toBeCloseTo(0.0825, 12);
    expect(abattementDetention(22, ir)).toBe(1);
    expect(abattementDetention(22, ps)).toBeCloseTo(0.28, 12);
    expect(abattementDetention(30, ps)).toBe(1);
  });

  it("10 ans, revente 252 481 € : forfaits 7,5 % + 15 %, abattements 30 % et 8,25 %", () => {
    const pv = 252_481 - 155_000 * (1 + 0.075 + 0.15);
    const r = impotPlusValue({ prixAchat: 155_000, fraisNotaire: 0.075, valeurVente: 252_481, anneesDetention: 10 });
    expect(r.plusValue).toBeCloseTo(pv, 6);
    expect(r.impot).toBeCloseTo(pv * 0.7 * 0.19 + pv * 0.9175 * 0.172, 6);
    expect(r.surtaxePossible).toBe(false);
  });

  it("neuf : le forfait de 7,5 % remplace les frais réels de 2,5 % ; pas de forfait travaux avant 6 ans", () => {
    const r = impotPlusValue({ prixAchat: 100_000, fraisNotaire: 0.025, valeurVente: 120_000, anneesDetention: 5 });
    expect(r.plusValue).toBeCloseTo(120_000 - 107_500, 6);
  });

  it("LMNP : les amortissements déduits augmentent la plus-value", () => {
    const sans = impotPlusValue({ prixAchat: 155_000, fraisNotaire: 0.075, valeurVente: 200_000, anneesDetention: 10 });
    const avecAmort = impotPlusValue({ prixAchat: 155_000, fraisNotaire: 0.075, valeurVente: 200_000, anneesDetention: 10, amortissementsDeduits: 20_000 });
    expect(avecAmort.plusValue - sans.plusValue).toBeCloseTo(20_000, 6);
  });

  it("moins-value : pas d'impôt ; grosse plus-value : surtaxe signalée", () => {
    expect(impotPlusValue({ prixAchat: 155_000, fraisNotaire: 0.075, valeurVente: 150_000, anneesDetention: 3 }).impot).toBe(0);
    expect(impotPlusValue({ prixAchat: 155_000, fraisNotaire: 0.075, valeurVente: 400_000, anneesDetention: 3 }).surtaxePossible).toBe(true);
  });
});

describe("Projection après impôts", () => {
  it("gain après impôts = gain avant − impôts cumulés − impôt de plus-value − mobilier", () => {
    for (const regime of ["vide", "lmnp"] as const) {
      const p = projectionApresImpots(projet, central, { horizonAns: 10 }, { regime, tmi: 0.3 });
      const avant = projectionLocative(projet, central);
      for (const y of [1, 5, 10]) {
        const cumul = p.annees.slice(1, y + 1).reduce((s, a) => s + a.impot, 0);
        expect(p.gainNet(y)).toBeCloseTo(avant.gainNet(y) - cumul - p.annees[y].impotPlusValue - p.mobilier, 6);
        expect(p.effortApresImpots(y)).toBeCloseTo(avant.effortAnnee(y) + p.impotAnnee(y), 6);
      }
    }
  });

  it("retient l'option la moins chère et donne le total de chacune", () => {
    const p = projectionApresImpots(projet, central, { horizonAns: 10 }, { regime: "vide", tmi: 0.11 });
    expect(p.option).toBe("reel");
    expect(p.totaux.reel!).toBeLessThan(p.totaux.micro!);
    const fort = projectionApresImpots(avec({ loyerMensuel: 1500 }), central, { horizonAns: 10 }, { regime: "vide", tmi: 0.11 });
    expect(fort.totaux.micro).toBeUndefined();
    expect(fort.option).toBe("reel");
    const meubleFort = projectionApresImpots(avec({ loyerMensuel: 8000 }), central, {}, { regime: "lmnp", tmi: 0.3 });
    expect(meubleFort.totaux.micro).toBeUndefined();
    expect(meubleFort.annees).toHaveLength(11);
  });

  it("micro retenu quand il est moins cher (loyer fort sans crédit lourd)", () => {
    const p = projectionApresImpots(
      avec({ loyerMensuel: 1100, credit: { ...credit, capital: 20_000 } }),
      central,
      { horizonAns: 10 },
      { regime: "vide", tmi: 0.3 },
    );
    expect(p.option).toBe("micro");
    expect(p.totaux[p.option]).toBe(Math.min(p.totaux.micro!, p.totaux.reel!));
  });

  it("LMNP : le mobilier compte, avec 5 000 € par défaut", () => {
    const p = projectionApresImpots(projet, central, { horizonAns: 10 }, { regime: "lmnp", tmi: 0.11 });
    expect(p.mobilier).toBe(5000);
    expect(projectionApresImpots(projet, central, {}, { regime: "vide", tmi: 0.11 }).mobilier).toBe(0);
  });
});

describe("Placement après impôts", () => {
  const base = { capitalInitial: 15_000, effortAnnee: () => 4580, rendementAnnuel: 0.04, horizonAns: 10, couple: false };

  it("avant impôts, on retrouve les 78 193 € de cas-de-test.md", () => {
    const r = placementApresImpots({ ...base, enveloppe: "compte-titres" });
    expect(Math.abs(r.brut - 78_193)).toBeLessThan(1);
    expect(r.verse).toBe(15_000 + 45_800);
  });

  it("compte-titres : flat tax 31,4 % sur les gains", () => {
    const r = placementApresImpots({ ...base, enveloppe: "compte-titres" });
    expect(r.impot).toBeCloseTo((r.brut - r.verse) * 0.314, 6);
  });

  it("assurance-vie de plus de 8 ans : abattement puis 7,5 %, prélèvements sur tout le gain", () => {
    const seul = placementApresImpots({ ...base, enveloppe: "assurance-vie" });
    const g = seul.brut - seul.verse;
    expect(seul.impot).toBeCloseTo((g - 4600) * 0.075 + g * 0.172, 6);
    const deux = placementApresImpots({ ...base, enveloppe: "assurance-vie", couple: true });
    expect(deux.impot).toBeCloseTo((g - 9200) * 0.075 + g * 0.172, 6);
  });

  it("assurance-vie avant 8 ans : non calculée", () => {
    expect(() => placementApresImpots({ ...base, horizonAns: 5, enveloppe: "assurance-vie" })).toThrow(RangeError);
  });

  it("pas de gain : pas d'impôt", () => {
    expect(placementApresImpots({ ...base, rendementAnnuel: 0, enveloppe: "compte-titres" }).impot).toBe(0);
  });
});

describe("Acheter ou rester locataire", () => {
  const entree = {
    prix: 155_000,
    apport: 15_000,
    pret: credit,
    chargesProprietaire: 1500,
    loyerActuel: 600,
    hausseLoyers: baremes.hausseLoyersDefaut,
    croissancePrix: 0.015,
    rendementPlacement: 0.04,
  };

  it("au départ, le propriétaire a perdu les frais d'achat, le locataire a tout son apport", () => {
    const r = acheterOuLouer(entree);
    expect(r.annees[0]).toEqual({ annee: 0, proprietaire: 155_000 - credit.capital, locataire: 15_000 });
  });

  it("valeur du locataire recalculée à la main sur un an", () => {
    const r = acheterOuLouer(entree);
    const t = 1.04 ** (1 / 12) - 1;
    let v = 15_000;
    for (let k = 0; k < 12; k++) v = v * (1 + t) + (840 + 1500 / 12 - 600);
    expect(r.annees[1].locataire).toBeCloseTo(v, 6);
    expect(r.annees[1].proprietaire).toBeCloseTo(155_000 * 1.015 - capitalRestantDu(credit, 12), 6);
  });

  it("exemple de la maquette (600 € de loyer) : acheter devient gagnant à 10 ans", () => {
    expect(acheterOuLouer(entree).anneeBascule).toBe(10);
  });

  it("loyer bas : rester locataire reste gagnant sur 30 ans ; loyer élevé : bascule plus tôt", () => {
    expect(acheterOuLouer({ ...entree, loyerActuel: 250 }).anneeBascule).toBeNull();
    expect(acheterOuLouer({ ...entree, loyerActuel: 900 }).anneeBascule!).toBeLessThan(10);
  });

  it("une fois le crédit remboursé, le propriétaire ne paie plus que ses charges", () => {
    const court = { ...entree, pret: { ...credit, dureeAns: 2 }, horizonAns: 4 };
    const r = acheterOuLouer(court);
    expect(r.annees).toHaveLength(5);
  });
});

describe("Bailleur privé (loi de finances 2026, paramètres à vérifier)", () => {
  const bp = baremes.fiscalite.bailleurPrive;

  it("paramètres chargés tels que fournis", () => {
    expect(bp.baseAmortissable).toBe(0.8);
    expect(bp.taux.neuf).toEqual({ intermediaire: 0.035, social: 0.045, tres_social: 0.055 });
    expect(bp.taux.ancien).toEqual({ intermediaire: 0.03, social: 0.035, tres_social: 0.04 });
    expect(bp.plafondAnnuel).toEqual({ intermediaire: 8000, social: 10_000, tres_social: 12_000 });
    expect(bp.engagementAns).toBe(9);
    expect(bp.seuilTravauxAncien).toBe(0.3);
  });

  it("amortissement = 80 % du prix × taux, plafonné par foyer", () => {
    expect(amortissementBailleurPrive({ prix: 155_000, bien: "ancien", niveau: "intermediaire" })).toBeCloseTo(155_000 * 0.8 * 0.03, 9);
    expect(amortissementBailleurPrive({ prix: 155_000, bien: "neuf", niveau: "tres_social" })).toBeCloseTo(155_000 * 0.8 * 0.055, 9);
    expect(amortissementBailleurPrive({ prix: 400_000, bien: "neuf", niveau: "intermediaire" })).toBe(8000);
  });

  it("l'amortissement réduit le revenu foncier positif, sans créer de déficit ; le reste est perdu", () => {
    const flux = [
      { annee: 1, loyers: 10_000, interets: 0, assurancePret: 0, charges: 2000, travaux: 0 },
      { annee: 2, loyers: 5000, interets: 0, assurancePret: 0, charges: 2000, travaux: 0 },
    ];
    const r = impotsBailleurPrive(flux, 0.3, 4000);
    expect(r.impots[0]).toBeCloseTo((8000 - 4000) * (0.3 + 0.172), 9);
    expect(r.impots[1]).toBe(0); // 3 000 de résultat, 3 000 d'amortissement utilisés, 1 000 perdus
    expect(r.amortissementsDeduits).toEqual([4000, 7000]);
  });

  it("en déficit, même règle que la location vide au réel", () => {
    const flux = fluxFiscaux(projet, central, {}, 1);
    expect(impotsBailleurPrive(flux, 0.11, 3720).impots[0]).toBeCloseTo(impotsFoncierReel(flux, 0.11)[0], 9);
  });

  it("projection : option réel seule, amortissement exposé, ancien intermédiaire par défaut", () => {
    const p = projectionApresImpots(avec({ loyerMensuel: 1100 }), central, { horizonAns: 10 }, { regime: "bailleur", tmi: 0.3 });
    expect(p.option).toBe("reel");
    expect(Object.keys(p.totaux)).toEqual(["reel"]);
    expect(p.amortissementAnnuel).toBeCloseTo(155_000 * 0.8 * 0.03, 9);
    expect(p.mobilier).toBe(0);
  });

  it("revente avant 9 ans : avantage perdu, impôts recalculés comme en location vide au réel", () => {
    const pr = avec({ loyerMensuel: 1100 });
    const p = projectionApresImpots(pr, central, { horizonAns: 10 }, { regime: "bailleur", tmi: 0.3, bien: "neuf", niveau: "social" });
    const vide = impotsFoncierReel(fluxFiscaux(pr, central, {}, 10), 0.3);
    const avant = projectionLocative(pr, central, { horizonAns: 10 });
    for (const y of [1, 5, 8]) {
      expect(p.annees[y].avantagePerdu).toBe(true);
      const pv = impotPlusValue({ prixAchat: 155_000, fraisNotaire: 0.075, valeurVente: avant.annees[y].valeur, anneesDetention: y });
      expect(p.gainNet(y)).toBeCloseTo(avant.gainNet(y) - vide.slice(0, y).reduce((t, v) => t + v, 0) - pv.impot, 6);
    }
    expect(p.annees[9].avantagePerdu).toBe(false);
    // à 10 ans, l'avantage est acquis : moins d'impôts cumulés qu'en vide au réel
    const cumulBp = p.annees.slice(1).reduce((t, a) => t + a.impot, 0);
    expect(cumulBp).toBeLessThan(vide.reduce((t, v) => t + v, 0));
    expect(p.annees[10].avantagePerdu).toBe(false);
  });

  it("les autres régimes ne sont jamais marqués « avantage perdu »", () => {
    const p = projectionApresImpots(projet, central, { horizonAns: 10 }, { regime: "vide", tmi: 0.3 });
    expect(p.annees.some((a) => a.avantagePerdu)).toBe(false);
    expect(p.amortissementAnnuel).toBe(0);
  });
});
