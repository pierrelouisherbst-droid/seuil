"use client";

import { useMemo, useState } from "react";
import { useEtatSimulation } from "@/components/etat";
import { Choix, Curseur } from "@/components/champs";
import { Apparition, Barre } from "@/components/motion";
import { Carte, Mention, Retour } from "@/components/ui";
import {
  LIBELLES_STRESS,
  appliquerStress,
  baremes,
  comparatifPlacement,
  formatEuros,
  indiceSolidite,
  placementApresImpots,
  projectionApresImpots,
  projectionLocative,
  type IdStress,
  type NomScenario,
} from "@/lib/calcul";
import { AvertissementBailleur, BadgeAVerifier, NIVEAUX } from "@/components/fiscalite";
import { BORNES, TRANCHES_PCT, type EtatSimulation } from "@/lib/partage/etat";
import { projetLocatif, simuler } from "@/lib/partage/simulation";
import { Graphique, type Serie } from "./Graphique";

const HORIZON = baremes.solidite.horizonAns;
const SCENARIOS: { id: NomScenario; l: string; puce: string; trait: Serie["couleur"]; bord: string }[] = [
  { id: "pessimiste", l: "Pessimiste", puce: "bg-data-orange", trait: "stroke-data-orange", bord: "border-data-orange" },
  { id: "central", l: "Central", puce: "bg-accent", trait: "stroke-accent", bord: "border-accent" },
  { id: "optimiste", l: "Optimiste", puce: "bg-data-blue", trait: "stroke-data-blue", bord: "border-data-blue" },
];
const STRESS: IdStress[] = ["vacance", "taxe-fonciere", "travaux", "baisse-prix"];

const pct = (v: number, d = 1) =>
  new Intl.NumberFormat("fr-FR", { style: "percent", minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
/** « +9 900 € » / « −4 400 € », à la centaine (comme la maquette). */
const signe = (v: number) => `${v >= 0 ? "+" : "−"}${formatEuros(Math.abs(Math.round(v / 100) * 100))}`;

export default function Projections() {
  const { etat, maj, requete } = useEtatSimulation();
  const regime = etat.regime;
  const [scenario, setScenario] = useState<NomScenario>("central");
  const [actifs, setActifs] = useState<IdStress[]>([]);
  const [rendement, setRendement] = useState(baremes.rendementPlacementDefaut);

  const s = useMemo(() => simuler(etat), [etat]);
  const projet = useMemo(() => projetLocatif(etat, s), [etat, s]);

  const projections = useMemo(() => {
    const parScenario = {} as Record<
      NomScenario,
      { avant: ReturnType<typeof projectionLocative>; apres: ReturnType<typeof projectionApresImpots> | null }
    >;
    for (const { id } of SCENARIOS) {
      const c = appliquerStress({ projet, scenario: baremes.scenarios[id], options: { horizonAns: HORIZON } }, actifs);
      parScenario[id] = {
        avant: projectionLocative(c.projet, c.scenario, c.options),
        apres:
          regime === "avant"
            ? null
            : projectionApresImpots(c.projet, c.scenario, c.options, {
                regime,
                tmi: etat.tmi / 100,
                mobilier: etat.mobilier,
                niveau: etat.niveau,
                bien: etat.bien,
              }),
      };
    }
    return parScenario;
  }, [projet, actifs, regime, etat.tmi, etat.mobilier, etat.niveau, etat.bien]);

  const { avant: p, apres: fp } = projections[scenario];
  const gain = (y: number) => (fp ? fp.gainNet(y) : p.gainNet(y));
  const gain10 = gain(HORIZON);
  const solidite = indiceSolidite(gain10);
  const comparatif = comparatifPlacement(p, { rendementAnnuel: rendement, horizonAns: HORIZON });
  const placementNet = fp
    ? placementApresImpots({
        capitalInitial: etat.apport + fp.mobilier,
        effortAnnee: fp.effortApresImpots,
        rendementAnnuel: rendement,
        horizonAns: HORIZON,
        enveloppe: etat.enveloppe,
        couple: etat.duo,
      })
    : null;
  const pvHorizon = fp ? fp.annees[HORIZON] : null;
  const valeurPlacementAffichee = placementNet ? placementNet.net : comparatif.placement;
  const valeurBienAffichee = comparatif.valeurNetteBien - (pvHorizon ? pvHorizon.impotPlusValue : 0);
  const max = Math.max(valeurPlacementAffichee, valeurBienAffichee, 1);
  const effortMois = (fp ? fp.effortApresImpots(1) : p.effortAnnuel) / 12;
  const sc = p.scenario;

  const libelles = LIBELLES_STRESS();
  const series: Serie[] = SCENARIOS.map((x) => ({
    id: x.id,
    libelle: x.l,
    valeurs: (projections[x.id].apres ?? projections[x.id].avant).annees.map((a) => a.gainNet),
    couleur: x.trait,
    active: x.id === scenario,
  }));

  if (s.rienAEmprunter) {
    return (
      <div className="mx-auto max-w-xl px-5 pt-5 pb-8">
        <Retour href={`/resultat/${requete}`} libelle="Retour au résultat" />
        <p className="mt-6 rounded-2xl border border-data-orange p-4 text-sm">
          Sans prêt possible, il n&apos;y a pas de projection locative à faire. Reviens à ta situation pour ajuster tes crédits ou tes
          revenus.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1100px] px-5 pt-5 pb-8 md:px-8 lg:pt-8">
      <div className="flex items-center gap-3">
        <Retour href={`/resultat/${requete}`} libelle="Retour au résultat" />
        <span className="text-sm text-muted">
          Investissement locatif · bien à {formatEuros(projet.prix)}, loué {formatEuros(projet.loyerMensuel)}
        </span>
      </div>

      <h1 className="mt-[18px] font-display text-[32px] leading-[1.08] font-bold tracking-[-1px] lg:text-[44px]">Ce que ça te rapporte</h1>

      <dl className="mt-[18px] grid grid-cols-3 gap-2">
        {[
          { l: "Rendement brut", v: pct(p.rendementBrut), c: "" },
          { l: "Net de charges", v: pct(p.rendementNet), c: "" },
          {
            l: `${effortMois >= 0 ? "Effort / mois" : "Gain / mois"}${fp ? ", an 1" : ""}`,
            v: `${effortMois >= 0 ? "−" : "+"}${formatEuros(Math.abs(Math.round(effortMois)))}`,
            c: effortMois >= 0 ? "text-data-orange" : "text-accent",
          },
        ].map((k) => (
          <div key={k.l} className="flex flex-col rounded-[14px] border border-border bg-surface p-3">
            <dt className="order-2 text-xs text-muted lg:text-sm">{k.l}</dt>
            <dd className={`order-1 font-display text-xl font-bold tabular-nums lg:text-2xl ${k.c}`}>{k.v}</dd>
          </div>
        ))}
      </dl>

      <Fiscalite etat={etat} maj={maj} option={fp?.option ?? null} amortissement={fp?.amortissementAnnuel ?? 0} />

      <div className="mt-[18px] grid gap-[18px] lg:grid-cols-2 lg:items-start lg:gap-8">
        <Apparition>
          <Carte className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold">Ton gain net, année par année</h2>
              <span className="text-xs text-muted">{fp ? "après impôts" : "avant impôts"}</span>
            </div>
            <Graphique series={series} />
            <div role="group" aria-label="Scénario" className="grid grid-cols-3 gap-1.5">
              {SCENARIOS.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={scenario === x.id}
                  onClick={() => setScenario(x.id)}
                  className={`min-h-11 rounded-xl border text-[13px] font-semibold transition-colors duration-200 ${
                    scenario === x.id ? `${x.bord} bg-track` : "border-border hover:border-border-strong"
                  }`}
                >
                  <span className={`mr-1.5 inline-block size-2 rounded-full ${x.puce}`} aria-hidden="true" />
                  {x.l}
                </button>
              ))}
            </div>
            <dl className="grid grid-cols-3 gap-2 border-t border-border pt-3">
              {[1, 5, 10].map((a) => {
                const g = gain(a);
                return (
                  <div key={a} className="flex flex-col">
                    <dt className="order-2 text-xs text-muted">{a === 1 ? "À 1 an" : `À ${a} ans`}</dt>
                    <dd className={`order-1 font-display text-[17px] font-bold tabular-nums ${g >= 0 ? "text-accent" : "text-data-orange"}`}>
                      {signe(g)}
                    </dd>
                  </div>
                );
              })}
            </dl>
            <p className="text-xs text-muted">
              Prix {sc.croissancePrixAnnuelle ? `+${pct(sc.croissancePrixAnnuelle)}` : "stables"} par an, {sc.moisVacance} mois de vacance par
              an, loyer stable.{" "}
              {gain(1) < 0 && `Au début, le résultat est négatif : ce sont les frais d'achat (notaire et garantie${fp?.mobilier ? ", mobilier" : ""}).`}
              {fp && " Chaque année compte l'impôt sur les loyers ; l'année de revente compte aussi l'impôt sur la plus-value."}
              {fp?.regime === "bailleur" &&
                ` Revendre avant ${baremes.fiscalite.bailleurPrive.engagementAns} ans fait perdre l'avantage : avant cette date, la courbe compte l'impôt sans amortissement.`}
            </p>
          </Carte>
        </Apparition>

        <div className="flex flex-col gap-[18px]">
          <Apparition delai={0.1}>
            <Carte className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-semibold">Et si ça tourne mal ?</h2>
                <span
                  className={`rounded-full px-3 py-1 text-[13px] font-semibold ${
                    solidite === "Solide" ? "bg-accent text-on-accent" : solidite === "Correct" ? "bg-text text-bg" : "bg-data-orange text-on-accent"
                  }`}
                >
                  {solidite}
                </span>
              </div>
              {STRESS.map((id) => {
                const on = actifs.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setActifs(on ? actifs.filter((x) => x !== id) : [...actifs, id])}
                    className={`flex min-h-12 items-center justify-between gap-3 rounded-xl border px-3.5 text-left text-sm transition-colors duration-200 ${
                      on ? "border-accent bg-surface-2" : "border-border bg-sunken hover:border-border-strong"
                    }`}
                  >
                    <span>{libelles[id]}</span>
                    <span className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 ${on ? "justify-end bg-accent" : "justify-start bg-border-strong"}`} aria-hidden="true">
                      <span className="size-4 rounded-full bg-text" />
                    </span>
                  </button>
                );
              })}
              <p className="text-[13px] text-muted">
                Gain à {HORIZON} ans dans ce scénario : <span className="text-text tabular-nums">{signe(gain10)}</span>. Au-dessus de{" "}
                {formatEuros(baremes.solidite.solide)}, le projet est solide ; sous 0 €, il est fragile. Les courbes et les chiffres au-dessus se
                recalculent à chaque test.
              </p>
              {solidite === "Fragile" && (
                <p className="text-[13px]">
                  Ton projet ne tient pas bien les coups durs. Pour le renforcer : un loyer plus haut, un prix d&apos;achat plus bas ou plus
                  d&apos;apport.
                </p>
              )}
            </Carte>
          </Apparition>

          <Apparition delai={0.2}>
            <Carte className="flex flex-col gap-3">
              <h2 className="font-semibold">Et si tu plaçais plutôt cet argent ?</h2>
              {fp && (
                <Choix
                  libelle="Où tu placerais l'argent"
                  options={[
                    { valeur: "compte-titres", libelle: "Compte-titres" },
                    { valeur: "assurance-vie", libelle: "Assurance-vie" },
                  ]}
                  valeur={etat.enveloppe}
                  onChange={(v) => maj({ enveloppe: v })}
                />
              )}
              <p className="text-sm text-muted">
                {fp
                  ? `Même argent : ton apport${fp.mobilier ? " et le mobilier" : ""}, puis chaque mois ce que le bien te coûte après impôts, pendant ${HORIZON} ans.`
                  : effortMois >= 0
                  ? `Même effort : ton apport de ${formatEuros(etat.apport)} et ${formatEuros(Math.round(effortMois))} par mois, pendant ${HORIZON} ans.`
                  : `Ton apport de ${formatEuros(etat.apport)} placé pendant ${HORIZON} ans. Le bien te rapporte ${formatEuros(Math.round(-effortMois))} par mois : on le retire du placement pour comparer à argent égal.`}
              </p>
              <Curseur
                libelle="Rendement du placement"
                valeur={rendement * 100}
                min={1}
                max={8}
                pas={0.5}
                suffixe=" % / an"
                decimales={1}
                onChange={(v) => setRendement(v / 100)}
              />
              <div className="flex flex-col gap-2.5">
                <div>
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span>Immobilier, valeur nette à {HORIZON} ans</span>
                    <span className="font-semibold tabular-nums">{formatEuros(Math.round(valeurBienAffichee))}</span>
                  </div>
                  <Barre part={Math.max(0.04, valeurBienAffichee / max)} couleur="accent" delai={0} />
                </div>
                <div>
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span>Placement financier à {HORIZON} ans</span>
                    <span className="font-semibold tabular-nums">{formatEuros(Math.round(valeurPlacementAffichee))}</span>
                  </div>
                  <Barre part={Math.max(0.04, valeurPlacementAffichee / max)} couleur="data-blue" delai={0} />
                </div>
              </div>
              {pvHorizon?.surtaxePossible && (
                <p className="text-[13px] text-data-orange">
                  Grosse plus-value : une surtaxe peut s&apos;ajouter à la revente. Elle n&apos;est pas comptée ici.
                </p>
              )}
              <p className="text-[13px] text-muted">
                {placementNet
                  ? `Après impôts : impôt sur la plus-value déduit du bien (${formatEuros(Math.round(pvHorizon!.impotPlusValue))}), ${
                      etat.enveloppe === "compte-titres" ? "flat tax" : "fiscalité de l'assurance-vie après 8 ans"
                    } déduite du placement (${formatEuros(Math.round(placementNet.impot))}).`
                  : "Avant impôts."}{" "}
                Valeur nette = valeur du bien − capital restant dû − travaux. Le placement est plus souple, l&apos;immobilier se
                finance surtout avec l&apos;argent de la banque.
              </p>
            </Carte>
          </Apparition>
        </div>
      </div>
      <Mention className="mt-6" />
    </div>
  );
}

/** Choix du régime fiscal, de la tranche et du mobilier : tout est dans l'adresse, donc partageable. */
function Fiscalite({
  etat,
  maj,
  option,
  amortissement,
}: {
  etat: EtatSimulation;
  maj: (p: Partial<EtatSimulation>) => void;
  option: "micro" | "reel" | null;
  amortissement: number;
}) {
  return (
    <Carte className="mt-[18px] flex flex-col gap-3">
      <Choix
        libelle="Impôts"
        options={[
          { valeur: "avant", libelle: "Avant impôts" },
          { valeur: "vide", libelle: "Location vide" },
          { valeur: "lmnp", libelle: "Meublé (LMNP)" },
          { valeur: "bailleur", libelle: "Bailleur privé" },
        ]}
        colonnes="grid-cols-2 sm:grid-cols-4"
        valeur={etat.regime}
        onChange={(v) => maj({ regime: v })}
      />
      {etat.regime !== "avant" && (
        <>
          <Choix
            libelle="Ta tranche d'imposition (taux marginal)"
            options={TRANCHES_PCT.map((t) => ({ valeur: t, libelle: `${t} %` }))}
            valeur={etat.tmi}
            onChange={(v) => maj({ tmi: v })}
          />
          {etat.regime === "bailleur" && (
            <Choix
              libelle="Niveau de loyer (plus il est bas, plus l'amortissement est fort)"
              options={(Object.keys(NIVEAUX) as (keyof typeof NIVEAUX)[]).map((n) => ({ valeur: n, libelle: NIVEAUX[n] }))}
              valeur={etat.niveau}
              onChange={(v) => maj({ niveau: v })}
            />
          )}
          {etat.regime === "lmnp" && (
            <Curseur libelle="Mobilier à acheter" {...BORNES.mobilier} valeur={etat.mobilier} onChange={(v) => maj({ mobilier: v })} />
          )}
          <p className="text-[13px] text-muted">
            {etat.regime === "bailleur" ? (
              <>
                Location vide au réel : tu déduis intérêts, assurance et charges, puis tu amortis le bien de{" "}
                {formatEuros(Math.round(amortissement))} par an
                <BadgeAVerifier />. Tu loues {etat.bien === "neuf" ? "du neuf" : "de l'ancien rénové"} : c&apos;est ce qui fixe le taux.
              </>
            ) : etat.regime === "vide"
              ? option === "micro"
                ? "Micro-foncier retenu : un abattement forfaitaire sur les loyers coûte ici moins d'impôts que le réel."
                : "Réel retenu : tu déduis les intérêts, l'assurance et les charges, ce qui coûte ici moins d'impôts que le micro-foncier."
              : option === "micro"
                ? "Micro-BIC retenu : l'abattement forfaitaire coûte ici moins d'impôts que le réel."
                : "Réel retenu : en plus des charges, tu amortis le bien et le mobilier. Ces amortissements sont ajoutés à la plus-value à la revente."}{" "}
            {etat.regime !== "bailleur" &&
              `On choisit pour toi l'option la moins chère sur ${HORIZON} ans. Le loyer meublé est supposé égal au loyer vide.`}
          </p>
          {etat.regime === "bailleur" && <AvertissementBailleur bien={etat.bien} />}
        </>
      )}
    </Carte>
  );
}
