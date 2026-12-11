"use client";

import { useMemo } from "react";
import { useEtatSimulation } from "@/components/etat";
import { Choix, Curseur } from "@/components/champs";
import { Jauge } from "@/components/Jauge";
import { Apparition, NombreAnime } from "@/components/motion";
import { BoutonLien, Carte, Mention, Retour } from "@/components/ui";
import { baremes, formatEuros, planApport, scoreBanque, seuilPalier, type Conseil, type LigneScore } from "@/lib/calcul";
import { BORNES, MOIS_EPARGNE, type EtatSimulation } from "@/lib/partage/etat";

const pct = (v: number) => new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 1 }).format(v);
const criteres = baremes.scoreBanque.criteres;
const pa = baremes.parcoursAchat;

/** 40 → « 3 ans et 4 mois » */
function duree(mois: number): string {
  const a = Math.floor(mois / 12);
  const m = mois % 12;
  return [a ? `${a} an${a > 1 ? "s" : ""}` : "", m ? `${m} mois` : ""].filter(Boolean).join(" et ");
}

const LIBELLES_EPARGNE: Record<number, string> = { 0: "Pas encore", 1: "1 ou 2 mois", 3: "3 à 5 mois", 6: "6 mois et +" };

export default function Apport() {
  const { etat, maj, requete } = useEtatSimulation();
  const plan = useMemo(
    () =>
      planApport({
        prixVise: etat.prixVise,
        dejaEpargne: etat.apport,
        epargneMensuelle: etat.epargneMensuelle,
        apportConseillePct: baremes.apportConseillePct,
      }),
    [etat.prixVise, etat.apport, etat.epargneMensuelle],
  );
  const score = useMemo(
    () =>
      scoreBanque({
        contrat: etat.contrat,
        decouvert: etat.decouvert,
        credits: etat.typeCredit,
        dejaEpargne: etat.apport,
        prixVise: etat.prixVise,
        moisEpargne: etat.moisEpargne,
        revenus: etat.revenus + (etat.duo ? etat.revenus2 : 0),
        creditsMensuels: etat.typeCredit === "aucun" ? 0 : etat.credits,
        adultes: etat.duo ? 2 : 1,
        tauxEndettementMax: baremes.tauxEndettementMax,
      }),
    [etat],
  );

  const quand = new Date();
  quand.setMonth(quand.getMonth() + (plan.mois ?? 0));
  const quandTexte = quand.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

  return (
    <div className="mx-auto w-full max-w-[1100px] px-5 pt-5 pb-8 md:px-8 lg:pt-8">
      <div className="flex items-center gap-3">
        <Retour href="/" libelle="Retour à l'accueil" />
        <span className="text-sm text-muted">Étape 1 sur 3</span>
      </div>
      <h1 className="mt-[18px] font-display text-[32px] leading-[1.08] font-bold tracking-[-1px] lg:text-[44px]">Je prépare mon apport</h1>

      <div className="mt-[18px] grid gap-[18px] lg:grid-cols-2 lg:items-start lg:gap-8">
        <Apparition>
          <Carte className="flex flex-col gap-4">
            <h2 className="font-semibold">Ton plan d&apos;épargne</h2>
            <Curseur libelle="Prix du bien visé" {...BORNES.prixVise} valeur={etat.prixVise} onChange={(v) => maj({ prixVise: v })} />
            <Curseur libelle="Déjà mis de côté" {...BORNES.apport} valeur={etat.apport} onChange={(v) => maj({ apport: v })} />
            <Curseur
              libelle="Épargne par mois"
              {...BORNES.epargneMensuelle}
              valeur={etat.epargneMensuelle}
              onChange={(v) => maj({ epargneMensuelle: v })}
            />
            <div className="flex flex-col gap-1 border-t border-border pt-4">
              <p className="text-sm text-muted">
                Apport conseillé : {pct(baremes.apportConseillePct)} du prix, pour couvrir les frais de notaire et la garantie
              </p>
              <p className="font-display text-[30px] font-bold">
                <NombreAnime valeur={Math.round(plan.apportConseille)} />
              </p>
            </div>
            <div className="rounded-[14px] bg-accent p-4 text-on-accent" aria-live="polite">
              <p className="text-sm font-medium">{plan.mois === 0 ? "Ton apport" : "Tu y es dans"}</p>
              <p className="font-display text-[34px] leading-[1.1] font-bold tracking-[-1px]">
                {plan.mois === 0 ? "C'est déjà bon" : duree(plan.mois ?? 0)}
              </p>
              <p className="text-sm">
                {plan.mois === 0
                  ? "Il couvre déjà les frais. Tu peux passer à la simulation."
                  : `Apport atteint vers ${quandTexte}, en mettant ${formatEuros(etat.epargneMensuelle)} de côté chaque mois.`}
              </p>
            </div>
          </Carte>
        </Apparition>

        <Apparition delai={0.12}>
          <Carte className="flex flex-col gap-4">
            <div className="flex items-center gap-[18px]">
              <Jauge score={score.total} libelle="Score banque" />
              <div>
                <h2 className="font-display text-[22px] font-semibold">Score banque</h2>
                <p className="text-sm text-muted">Comment un banquier verrait ton dossier aujourd&apos;hui</p>
                <p
                  className={`mt-1.5 inline-block rounded-full px-3 py-0.5 text-[13px] font-semibold ${
                    ["bg-accent text-on-accent", "bg-text text-bg", "bg-data-orange text-on-accent"][
                      baremes.scoreBanque.verdicts.findIndex((v) => v.libelle === score.verdict)
                    ]
                  }`}
                >
                  {score.verdict}
                </p>
              </div>
            </div>

            <dl className="flex flex-col gap-2.5">
              {score.lignes.map((l) => (
                <div key={l.id} className="flex items-center gap-2.5 text-sm">
                  <span
                    aria-hidden="true"
                    className={`size-2.5 shrink-0 rounded-full ${l.points >= l.max / 2 ? "bg-accent" : "bg-data-orange"}`}
                  />
                  <dt className="min-w-0 flex-1">
                    {l.libelle}
                    <span className="block text-[13px] text-muted sm:ml-2 sm:inline">{detail(l, etat)}</span>
                  </dt>
                  <dd className="shrink-0 text-right text-muted tabular-nums">
                    <span className="text-text">{l.points}</span>/{l.max}
                  </dd>
                </div>
              ))}
            </dl>

            {score.conseils.length > 0 && (
              <div className="flex flex-col gap-2 border-t border-border pt-3.5">
                <h3 className="font-semibold">Pour gagner des points</h3>
                <ul className="flex flex-col gap-2">
                  {score.conseils.map((c) => (
                    <li key={c.critere} className="flex gap-2.5 text-sm">
                      <span className="min-w-[46px] font-semibold text-accent tabular-nums">+{c.gain}</span>
                      <span>{texteConseil(c, etat)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <details className="group border-t border-border pt-3.5">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-semibold">
                Ta situation pour le score
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" className="transition-transform group-open:rotate-180" aria-hidden="true">
                  <path d="m4 6 4 4 4-4" />
                </svg>
              </summary>
              <div className="mt-2 flex flex-col gap-4">
                <Choix
                  libelle={criteres.contrat.libelle}
                  options={criteres.contrat.niveaux.map((n) => ({ valeur: n.id, libelle: n.libelle }))}
                  valeur={etat.contrat}
                  onChange={(v) => maj({ contrat: v })}
                  colonnes="grid-cols-1 sm:grid-cols-2"
                />
                <Choix
                  libelle="Découvert sur tes 3 derniers relevés"
                  options={criteres.decouvert.niveaux.map((n) => ({ valeur: n.id, libelle: n.libelle }))}
                  valeur={etat.decouvert}
                  onChange={(v) => maj({ decouvert: v })}
                />
                <Choix
                  libelle="Tu épargnes chaque mois depuis"
                  options={MOIS_EPARGNE.map((m) => ({ valeur: m, libelle: LIBELLES_EPARGNE[m] ?? `${m} mois` }))}
                  valeur={etat.moisEpargne}
                  onChange={(v) => maj({ moisEpargne: v })}
                  colonnes="grid-cols-2 sm:grid-cols-4"
                />
                <Choix
                  libelle={criteres.credits.libelle}
                  options={criteres.credits.niveaux.map((n) => ({ valeur: n.id, libelle: n.libelle }))}
                  valeur={etat.typeCredit}
                  onChange={(v) => maj(v === "aucun" ? { typeCredit: v, credits: 0 } : { typeCredit: v })}
                />
                {etat.typeCredit !== "aucun" && (
                  <Curseur libelle="Ce que tu rembourses par mois" {...BORNES.credits} valeur={etat.credits} onChange={(v) => maj({ credits: v })} />
                )}
                <Choix
                  libelle="Tu achètes"
                  options={[
                    { valeur: false, libelle: "Seul" },
                    { valeur: true, libelle: "À deux" },
                  ]}
                  valeur={etat.duo}
                  onChange={(v) => maj({ duo: v })}
                />
                <Curseur libelle="Tes revenus nets par mois" {...BORNES.revenus} valeur={etat.revenus} onChange={(v) => maj({ revenus: v })} />
                {etat.duo && (
                  <Curseur libelle="Revenus du co-emprunteur" {...BORNES.revenus2} valeur={etat.revenus2} onChange={(v) => maj({ revenus2: v })} />
                )}
              </div>
            </details>
            <details className="group border-t border-border pt-3.5">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-semibold">
                Tout le barème
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" className="transition-transform group-open:rotate-180" aria-hidden="true">
                  <path d="m4 6 4 4 4-4" />
                </svg>
              </summary>
              <Bareme />
            </details>
            <p className="rounded-[14px] bg-surface-2 p-3 text-[13px] text-muted">
              Outil pédagogique : ce n&apos;est pas la décision d&apos;une banque. Les points viennent d&apos;un barème Seuil, détaillé ci-dessus ;
              chaque banque a ses propres critères.
            </p>
          </Carte>
        </Apparition>
      </div>

      <section className="mt-8 flex flex-col gap-3 lg:max-w-[640px]">
        <h2 className="font-display text-xl font-semibold">Le parcours d&apos;achat</h2>
        <ol className="flex flex-col">
          {[
            { t: "L'offre d'achat", d: "Tu proposes un prix, le vendeur accepte ou négocie." },
            { t: "Le compromis", d: `Tu as ${pa.retractationJours} jours pour te rétracter sans frais.` },
            {
              t: "L'offre de prêt",
              d: `La banque t'envoie l'offre, ${pa.reflexionOffrePretJours} jours de réflexion avant de signer.`,
            },
            {
              t: "L'acte chez le notaire",
              d: `Tu signes et tu récupères les clés, en général ${pa.compromisActeMois} mois après le compromis.`,
            },
          ].map((s, i, l) => (
            <li key={s.t} className="flex gap-3.5">
              <div className="flex flex-col items-center">
                <span className="flex size-7 items-center justify-center rounded-full border-2 border-accent text-[13px] font-semibold text-accent">
                  {i + 1}
                </span>
                {i < l.length - 1 && <span aria-hidden="true" className="mt-1 w-0.5 flex-1 bg-border" />}
              </div>
              <div className="pb-3">
                <p className="font-semibold">{s.t}</p>
                <p className="text-sm text-muted">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <BoutonLien href={`/simulateur/${requete}`} className="mt-4 w-full lg:w-auto">
        Passer à la simulation
      </BoutonLien>
      <Mention className="mt-6" />
    </div>
  );
}

/** Ce que l'on a retenu pour chaque critère, en clair. */
function detail(l: LigneScore, e: EtatSimulation): string {
  if (l.niveau !== undefined) return l.niveau;
  const v = l.valeur ?? 0;
  if (l.id === "apport") return `${pct(v)} du prix`;
  if (l.id === "epargne") return LIBELLES_EPARGNE[e.moisEpargne] ?? `${v} mois`;
  return `${formatEuros(Math.round(v / 10) * 10)} par ${e.duo ? "adulte" : "mois"}`;
}

function texteConseil(c: Conseil, e: EtatSimulation): string {
  if (c.texte) return c.texte;
  const cible = c.cible ?? 0;
  if (c.critere === "apport") {
    const manque = Math.max(0, cible * e.prixVise - e.apport);
    return `Mettre ${formatEuros(Math.ceil(manque / 100) * 100)} de plus de côté (${pct(cible)} du prix visé)`;
  }
  if (c.critere === "epargne") return `Épargner chaque mois pendant ${cible} mois d'affilée`;
  return `Garder au moins ${formatEuros(cible)} par ${e.duo ? "adulte" : "mois"} une fois le crédit payé : plus de revenus ou moins de crédits en cours`;
}

/** Le barème complet, tel qu'il est dans baremes.json : rien de caché. */
function Bareme() {
  const lignes: { critere: string; niveaux: [string, number][] }[] = [
    { critere: criteres.contrat.libelle, niveaux: criteres.contrat.niveaux.map((n) => [n.libelle, n.points]) },
    {
      critere: `${criteres.apport.libelle} déjà épargné`,
      niveaux: [
        ...criteres.apport.paliers.map((p): [string, number] =>
          "des" in p ? [`${pct(p.des)} du prix ou plus`, p.points] : ["Moins, mais pas rien", p.points],
        ),
        ["Rien", 0],
      ],
    },
    { critere: `${criteres.decouvert.libelle} (3 derniers mois)`, niveaux: criteres.decouvert.niveaux.map((n) => [n.libelle, n.points]) },
    {
      critere: criteres.epargne.libelle,
      niveaux: [...criteres.epargne.paliers.map((p): [string, number] => [`${seuilPalier(p)} mois d'affilée ou plus`, p.points]), ["Pas encore", 0]],
    },
    {
      critere: `${criteres.reste_a_vivre.libelle} par adulte, une fois payés la mensualité maximale et les crédits`,
      niveaux: [
        ...criteres.reste_a_vivre.paliers.map((p): [string, number] => [`${formatEuros(seuilPalier(p))} ou plus`, p.points]),
        ["Moins", 0],
      ],
    },
    { critere: criteres.credits.libelle, niveaux: criteres.credits.niveaux.map((n) => [n.libelle, n.points]) },
  ];
  return (
    <div className="mt-2 flex flex-col gap-3 text-sm">
      {lignes.map((l) => (
        <div key={l.critere}>
          <p className="font-semibold">{l.critere}</p>
          <ul className="mt-1 flex flex-col gap-0.5 text-muted">
            {l.niveaux.map(([t, p]) => (
              <li key={t} className="flex justify-between gap-3">
                <span>{t}</span>
                <span className="tabular-nums">{p} pts</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <p className="text-muted">
        Verdict :{" "}
        {baremes.scoreBanque.verdicts
          .map((v, i, l) => (i < l.length - 1 ? `« ${v.libelle} » dès ${v.des} points` : `« ${v.libelle} » en dessous`))
          .join(", ")}
        .
      </p>
    </div>
  );
}
