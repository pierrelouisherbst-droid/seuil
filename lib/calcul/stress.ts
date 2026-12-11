/** Stress tests et indice de solidité. Chaque choc recalcule toute la projection. */
import { baremes, type ParametresStress, type Scenario, type SeuilsSolidite } from "./baremes";
import { projectionLocative, type OptionsProjection, type ProjectionLocative, type ProjetLocatif } from "./locatif";

export type Solidite = "Solide" | "Correct" | "Fragile";
export type IdStress = "vacance" | "taxe-fonciere" | "travaux" | "baisse-prix";

export interface ResultatStress {
  id: IdStress;
  libelle: string;
  projection: ProjectionLocative;
  gainNet10: number;
  indice: Solidite;
}

/** Gain à l'horizon > seuil solide : « Solide » ; > seuil correct : « Correct » ; sinon « Fragile ». */
export function indiceSolidite(gain: number, seuils: SeuilsSolidite = baremes.solidite): Solidite {
  if (gain > seuils.solide) return "Solide";
  if (gain > seuils.correct) return "Correct";
  return "Fragile";
}

export interface Chocs {
  projet: ProjetLocatif;
  scenario: Scenario;
  options: OptionsProjection;
}

export const LIBELLES_STRESS = (p: ParametresStress = baremes.stress): Record<IdStress, string> => ({
  vacance: `${p.vacanceMoisSupplementaires} mois sans locataire par an`,
  "taxe-fonciere": `Taxe foncière +${Math.round(p.hausseTaxeFonciere * 100)} %`,
  travaux: `${new Intl.NumberFormat("fr-FR").format(p.travauxMontant)} € de travaux en année ${p.travauxAnnee}`,
  "baisse-prix": `Prix du marché −${Math.round(p.baissePrix * 100)} %`,
});

/** Applique un ou plusieurs chocs à la fois (ils se cumulent). */
export function appliquerStress(
  base: Chocs,
  actifs: readonly IdStress[],
  p: ParametresStress = baremes.stress,
): Chocs {
  let { projet, scenario, options } = base;
  if (actifs.includes("vacance")) {
    scenario = { ...scenario, moisVacance: scenario.moisVacance + p.vacanceMoisSupplementaires };
  }
  if (actifs.includes("taxe-fonciere")) {
    projet = { ...projet, charges: { ...projet.charges, taxeFonciere: projet.charges.taxeFonciere * (1 + p.hausseTaxeFonciere) } };
  }
  if (actifs.includes("travaux")) {
    options = { ...options, travaux: [...(options.travaux ?? []), { annee: p.travauxAnnee, montant: p.travauxMontant }] };
  }
  if (actifs.includes("baisse-prix")) {
    options = { ...options, decoteValeur: 1 - (1 - (options.decoteValeur ?? 0)) * (1 - p.baissePrix) };
  }
  return { projet, scenario, options };
}

/** Chaque choc pris seul, avec son indice de solidité. */
export function stressTests(
  projet: ProjetLocatif,
  scenario: Scenario,
  options: OptionsProjection = {},
  p: ParametresStress = baremes.stress,
  seuils: SeuilsSolidite = baremes.solidite,
): ResultatStress[] {
  const horizon = seuils.horizonAns;
  const opts: OptionsProjection = { ...options, horizonAns: Math.max(options.horizonAns ?? 0, horizon) };
  const libelles = LIBELLES_STRESS(p);
  const ids: IdStress[] = ["vacance", "taxe-fonciere", "travaux", "baisse-prix"];
  return ids.map((id) => {
    const c = appliquerStress({ projet, scenario, options: opts }, [id], p);
    const projection = projectionLocative(c.projet, c.scenario, c.options);
    const gainNet10 = projection.gainNet(horizon);
    return { id, libelle: libelles[id], projection, gainNet10, indice: indiceSolidite(gainNet10, seuils) };
  });
}
