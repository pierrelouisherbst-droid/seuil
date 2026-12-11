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

export function stressTests(
  projet: ProjetLocatif,
  scenario: Scenario,
  options: OptionsProjection = {},
  p: ParametresStress = baremes.stress,
  seuils: SeuilsSolidite = baremes.solidite,
): ResultatStress[] {
  const horizon = seuils.horizonAns;
  const opts: OptionsProjection = { ...options, horizonAns: Math.max(options.horizonAns ?? 0, horizon) };

  const chocs: { id: IdStress; libelle: string; projection: ProjectionLocative }[] = [
    {
      id: "vacance",
      libelle: `${p.vacanceMoisSupplementaires} mois de vacance en plus chaque année`,
      projection: projectionLocative(projet, { ...scenario, moisVacance: scenario.moisVacance + p.vacanceMoisSupplementaires }, opts),
    },
    {
      id: "taxe-fonciere",
      libelle: `Taxe foncière +${Math.round(p.hausseTaxeFonciere * 100)} %`,
      projection: projectionLocative(
        { ...projet, charges: { ...projet.charges, taxeFonciere: projet.charges.taxeFonciere * (1 + p.hausseTaxeFonciere) } },
        scenario,
        opts,
      ),
    },
    {
      id: "travaux",
      libelle: `${p.travauxMontant} € de travaux en année ${p.travauxAnnee}`,
      projection: projectionLocative(projet, scenario, {
        ...opts,
        travaux: [...(opts.travaux ?? []), { annee: p.travauxAnnee, montant: p.travauxMontant }],
      }),
    },
    {
      id: "baisse-prix",
      libelle: `Prix du bien −${Math.round(p.baissePrix * 100)} %`,
      projection: projectionLocative(projet, scenario, {
        ...opts,
        decoteValeur: 1 - (1 - (opts.decoteValeur ?? 0)) * (1 - p.baissePrix),
      }),
    },
  ];

  return chocs.map((c) => {
    const gainNet10 = c.projection.gainNet(horizon);
    return { ...c, gainNet10, indice: indiceSolidite(gainNet10, seuils) };
  });
}
