"use client";

import { useMemo } from "react";
import { useEtatSimulation } from "@/components/etat";
import { Choix, Curseur } from "@/components/champs";
import { Apparition, NombreAnime } from "@/components/motion";
import { BoutonLien, Carte, Mention, Retour } from "@/components/ui";
import { CarteCommunes } from "@/components/CarteCommunes";
import { Partage } from "@/components/Partage";
import {
  arrondirCapacite,
  arrondirMensualite,
  arrondirPrix,
  baremes,
  acheterOuLouer,
  capitalRestantDu,
  formatEuros,
  formatPourcent,
  projectionApresImpots,
  projectionLocative,
} from "@/lib/calcul";
import { BORNES, TRANCHES_PCT } from "@/lib/partage/etat";
import { AvertissementBailleur, BadgeAVerifier, NIVEAUX, NOMS_REGIMES } from "@/components/fiscalite";
import { financerPrix, projetLocatif, simuler } from "@/lib/partage/simulation";

const centaine = (v: number) => Math.round(v / 100) * 100;
const pct = (v: number, d = 1) =>
  new Intl.NumberFormat("fr-FR", { style: "percent", minimumFractionDigits: d, maximumFractionDigits: d }).format(v);

/** « Tout le territoire. » → « tout le territoire » : seule la première lettre passe en minuscule. */
const phrase = (t: string) => (t.charAt(0).toLowerCase() + t.slice(1)).replace(/\.$/, "");

/** Horizon de revente montré dans « achat à deux » (années, scénario central). */
const HORIZON_REVENTE = 5;

export default function Resultat() {
  const { etat, maj, requete } = useEtatSimulation();
  const s = useMemo(() => simuler(etat), [etat]);
  const projet = useMemo(() => projetLocatif(etat, s), [etat, s]);
  const central = useMemo(() => projectionLocative(projet, baremes.scenarios.central), [projet]);

  const prix = arrondirPrix(s.prix.prix);
  const annonce = useMemo(() => (etat.prixAnnonce > 0 ? financerPrix(etat, s, etat.prixAnnonce) : null), [etat, s]);
  /** Le bien étudié : celui de l'annonce s'il y en a une, sinon le budget maximal. */
  const prixBien = annonce ? etat.prixAnnonce : prix;
  const pretBien = annonce ? annonce.pret : s.pret;
  const location = useMemo(
    () =>
      acheterOuLouer({
        prix: prixBien,
        apport: etat.apport,
        pret: pretBien,
        chargesProprietaire: etat.taxeFonciere + etat.copropriete,
        loyerActuel: etat.loyerActuel,
        hausseLoyers: baremes.hausseLoyersDefaut,
        croissancePrix: baremes.scenarios.central.croissancePrixAnnuelle,
        rendementPlacement: baremes.rendementPlacementDefaut,
      }),
    [prixBien, etat.apport, pretBien, etat.taxeFonciere, etat.copropriete, etat.loyerActuel],
  );
  const regimes = useMemo(
    () =>
      (["vide", "lmnp", "bailleur"] as const).map((regime) =>
        projectionApresImpots(
          projet,
          baremes.scenarios.central,
          { horizonAns: 10 },
          { regime, tmi: etat.tmi / 100, mobilier: etat.mobilier, niveau: etat.niveau, bien: etat.bien },
        ),
      ),
    [projet, etat.tmi, etat.mobilier, etat.niveau, etat.bien],
  );
  const capacite = arrondirCapacite(s.credit.capital);
  const revenusFoyer = etat.revenus + (etat.duo ? etat.revenus2 : 0);
  const loc = etat.objectif === "loc";

  // Achat à deux : valeur nette du bien (valeur − capital restant dû) dans HORIZON_REVENTE ans, scénario central.
  const valeurRevente = prixBien * (1 + baremes.scenarios.central.croissancePrixAnnuelle) ** HORIZON_REVENTE;
  const valeurNetteRevente = valeurRevente - capitalRestantDu(pretBien, HORIZON_REVENTE * 12);

  return (
    <div className="mx-auto w-full max-w-[1100px] px-5 pt-5 pb-8 md:px-8 lg:pt-8">
      <div className="flex items-center gap-3">
        <Retour href={`/simulateur/${requete}`} libelle="Modifier ma situation" />
        <span className="text-sm text-muted">Étape 3 sur 3 · ton résultat</span>
      </div>

      <Apparition className="mt-[18px]">
        <h1 className="text-[15px] font-normal text-muted">Tu peux acheter un bien jusqu&apos;à</h1>
        <p className="font-display text-[52px] leading-[1.05] font-bold tracking-[-1.5px] text-accent lg:text-[72px]">
          <NombreAnime valeur={prix} pas={500} />
        </p>
        <p className="mt-1 text-sm text-muted">
          {etat.bien === "ancien" ? "Ancien" : "Neuf"} · {etat.duree} ans à {formatPourcent(s.tauxAnnuel)} · {formatEuros(revenusFoyer)} nets/mois
          {etat.duo ? " à deux" : ""} · {formatEuros(etat.apport)} d&apos;apport
        </p>
      </Apparition>

      {s.rienAEmprunter && (
        <p className="mt-[18px] rounded-2xl border border-data-orange p-4 text-sm">
          Avec {formatEuros(etat.credits)} de crédits par mois, la banque ne peut rien te prêter de plus : la règle des{" "}
          {pct(baremes.tauxEndettementMax, 0)} est déjà atteinte. Ton budget se limite à ton apport. Rembourse un crédit en
          cours ou ajoute des revenus, puis relance la simulation.
        </p>
      )}

      {annonce && (
        <section className={`mt-[18px] flex flex-col gap-2.5 rounded-[20px] border bg-surface p-[18px] ${annonce.depasse ? "border-data-orange" : "border-accent"}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold">Le bien de ton annonce : {formatEuros(etat.prixAnnonce)}</h2>
            <button type="button" onClick={() => maj({ prixAnnonce: 0 })} className="min-h-11 text-sm text-accent hover:text-accent-hover">
              Revenir à mon budget maximum
            </button>
          </div>
          <dl className="grid grid-cols-2 gap-2.5 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-[13px] text-muted">Frais de notaire</dt>
              <dd className="font-semibold tabular-nums">{formatEuros(centaine(annonce.fraisNotaire))}</dd>
            </div>
            <div>
              <dt className="text-[13px] text-muted">Prêt nécessaire</dt>
              <dd className="font-semibold tabular-nums">{formatEuros(arrondirCapacite(annonce.capital))}</dd>
            </div>
            <div>
              <dt className="text-[13px] text-muted">Mensualité</dt>
              <dd className={`font-semibold tabular-nums ${annonce.depasse ? "text-data-orange" : ""}`}>{formatEuros(arrondirMensualite(annonce.mensualite))}</dd>
            </div>
            <div>
              <dt className="text-[13px] text-muted">Maximum possible</dt>
              <dd className="font-semibold tabular-nums">{formatEuros(arrondirMensualite(s.credit.mensualiteMax))}</dd>
            </div>
          </dl>
          <p className="text-sm">
            {annonce.depasse
              ? `Trop cher pour ta situation : il faudrait ${formatEuros(arrondirMensualite(annonce.mensualite - s.credit.mensualiteMax))} de plus par mois. Négocie le prix, ajoute de l'apport ou cherche autour de ${formatEuros(prix)}.`
              : "Ça passe : la mensualité reste sous le maximum de la banque. Les onglets ci-dessous et les projections utilisent le prix de ce bien."}
          </p>
        </section>
      )}

      <div className="mt-[18px] grid gap-[18px] lg:grid-cols-2 lg:items-start lg:gap-8">
        <div className="flex flex-col gap-[18px]">
          <Apparition delai={0.15}>
            <Carte className="flex flex-col gap-3">
              <h2 className="font-semibold">D&apos;où vient ce budget</h2>
              <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-lg" aria-hidden="true">
                <div className="bg-accent" style={{ flex: s.credit.capital }} />
                <div className="bg-data-blue" style={{ flex: etat.apport }} />
              </div>
              <dl className="flex flex-col gap-1.5 text-sm">
                <Ligne puce="bg-accent" l="Prêt bancaire" v={formatEuros(capacite)} />
                <Ligne puce="bg-data-blue" l="Ton apport" v={formatEuros(etat.apport)} />
                <Ligne
                  alerte
                  l={`Frais de notaire (≈ ${pct(baremes.fraisNotaire[etat.bien])})`}
                  v={`− ${formatEuros(centaine(s.prix.fraisNotaire))}`}
                />
                <Ligne alerte l="Garantie du prêt" v={`− ${formatEuros(centaine(s.prix.garantie))}`} />
              </dl>
              <div className="grid grid-cols-2 gap-2.5 border-t border-border pt-3">
                <div>
                  <p className="text-[13px] text-muted">Mensualité</p>
                  <p className="font-display text-[22px] font-bold tabular-nums">{formatEuros(arrondirMensualite(s.mensualite))}</p>
                  <p className="text-xs text-muted">dont {formatEuros(arrondirMensualite(s.credit.assuranceMensuelle))} d&apos;assurance</p>
                </div>
                <div>
                  <p className="text-[13px] text-muted">Coût total du crédit</p>
                  <p className="font-display text-[22px] font-bold tabular-nums">{formatEuros(centaine(s.coutCredit))}</p>
                  <p className="text-xs text-muted">intérêts et assurance</p>
                </div>
              </div>
              {!s.rienAEmprunter && (
                <p className="border-t border-border pt-3 text-[13px] text-muted">
                  Taux total du crédit (TAEG, assurance et garantie comprises) :{" "}
                  <span className="text-text tabular-nums">{pct(s.usure.taeg, 2)}</span>
                  {" "}
                  · plafond légal (taux d&apos;usure, {baremes.periodeUsure}) : {pct(s.usure.seuil, 2)}
                </p>
              )}
            </Carte>
          </Apparition>

          {s.usure.depasse && (
            <section role="alert" className="flex gap-3 rounded-2xl border border-data-orange bg-surface p-4 text-sm">
              <IconeAlerte />
              <div>
                <p className="font-semibold text-data-orange">Ton taux total dépasse le taux d&apos;usure</p>
                <p className="mt-1">
                  {pct(s.usure.taeg, 2)} au lieu de {pct(s.usure.seuil, 2)} maximum : la banque n&apos;a pas le droit de te
                  prêter à ces conditions. Pour passer sous le plafond, fais baisser l&apos;assurance (tu peux en choisir une autre
                  que celle de la banque), négocie le taux ou raccourcis la durée.
                </p>
              </div>
            </section>
          )}

          {etat.primo && etat.objectif === "rp" && (
            <Apparition delai={0.3}>
              <section className="flex gap-3 rounded-2xl border border-dashed border-border-strong px-4 py-3.5 text-sm">
                <svg width="22" height="22" viewBox="0 0 22 22" fill="none" className="mt-0.5 shrink-0 stroke-accent" strokeWidth="2" aria-hidden="true">
                  <circle cx="11" cy="11" r="9" />
                  <path d="M11 10v5M11 7h.01" />
                </svg>
                <p>
                  <span className="font-semibold">Prêt à taux zéro possible.</span>{" "}
                  <span className="text-muted">
                    Tu es primo-accédant. Dans le neuf : {phrase(baremes.ptz.neuf)}. Dans l&apos;ancien : {phrase(baremes.ptz.ancien)}. Il dépend aussi de ton revenu fiscal : on ne le calcule pas
                    encore.
                  </span>
                </p>
              </section>
            </Apparition>
          )}
        </div>

        <div className="flex flex-col gap-[18px]">
          <div role="group" aria-label="Ce que tu veux faire du bien" className="grid grid-cols-2 gap-1.5 rounded-full border border-border bg-surface p-[5px]">
            {(
              [
                ["rp", "Y habiter"],
                ["loc", "Le louer"],
              ] as const
            ).map(([id, l]) => (
              <button
                key={id}
                type="button"
                aria-pressed={etat.objectif === id}
                onClick={() => maj({ objectif: id })}
                className={`min-h-11 rounded-full text-sm font-semibold transition-colors duration-200 ${
                  etat.objectif === id ? "bg-accent text-on-accent" : "text-text hover:bg-surface-2"
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          {!loc && (
            <Carte className="flex flex-col gap-3">
              <h2 className="font-semibold">Acheter ou rester locataire ?</h2>
              <Curseur libelle="Ton loyer actuel" {...BORNES.loyerActuel} valeur={etat.loyerActuel} onChange={(v) => maj({ loyerActuel: v })} />
              {location.anneeBascule !== null ? (
                <p className="text-[15px]">
                  Acheter devient gagnant au bout d&apos;environ{" "}
                  <span className="font-display text-[22px] font-bold text-accent tabular-nums">
                    {location.anneeBascule} an{location.anneeBascule > 1 ? "s" : ""}
                  </span>
                  .
                </p>
              ) : (
                <p className="text-[15px]">
                  Avec ce loyer, <span className="font-semibold text-data-orange">rester locataire reste plus intéressant sur 30 ans</span>.
                  Acheter se justifie ici pour d&apos;autres raisons (stabilité, liberté d&apos;aménager), pas pour l&apos;argent.
                </p>
              )}
              <p className="text-[13px] text-muted">
                On compare ce que tu possèdes dans chaque cas. Propriétaire : la valeur du bien (+{pct(baremes.scenarios.central.croissancePrixAnnuelle)} par
                an) moins ce qu&apos;il reste à rembourser. Locataire : ton apport placé à {pct(baremes.rendementPlacementDefaut)}, plus chaque mois
                la différence entre ce que coûterait l&apos;achat (mensualité, taxe foncière, copropriété) et ton loyer (+
                {pct(baremes.hausseLoyersDefaut, 2)} par an). Avant impôts et frais de revente. Si tu revends avant, tu perds surtout les frais
                d&apos;achat.
              </p>
            </Carte>
          )}

          {loc && (
            <Carte className="flex flex-col gap-3.5">
              <h2 className="font-semibold">Ton bien en location</h2>
              <Curseur libelle="Loyer mensuel" {...BORNES.loyer} valeur={etat.loyer} onChange={(v) => maj({ loyer: v })} />
              <Curseur libelle="Taxe foncière par an" {...BORNES.taxeFonciere} valeur={etat.taxeFonciere} onChange={(v) => maj({ taxeFonciere: v })} />
              <Curseur libelle="Charges de copropriété par an" {...BORNES.copropriete} valeur={etat.copropriete} onChange={(v) => maj({ copropriete: v })} />
              <Curseur libelle="Assurance propriétaire non occupant par an" {...BORNES.assurancePno} valeur={etat.assurancePno} onChange={(v) => maj({ assurancePno: v })} />
              <p className="text-[13px] text-muted">Valeurs de départ d&apos;exemple : mets celles de ton bien.</p>
              <div className="grid grid-cols-2 gap-2.5 border-t border-border pt-3">
                <div>
                  <p className="text-[13px] text-muted">Rendement brut</p>
                  <p className="font-display text-[22px] font-bold tabular-nums">{pct(central.rendementBrut, 2)}</p>
                </div>
                <div>
                  <p className="text-[13px] text-muted">{central.effortAnnuel >= 0 ? "Tu remets chaque mois" : "Le bien te rapporte"}</p>
                  <p className={`font-display text-[22px] font-bold tabular-nums ${central.effortAnnuel >= 0 ? "text-data-orange" : "text-accent"}`}>
                    {formatEuros(Math.abs(Math.round(central.effortAnnuel / 12)))}
                  </p>
                  <p className="text-xs text-muted">avant impôts, avec {baremes.scenarios.central.moisVacance} mois de vacance par an</p>
                </div>
              </div>

              <div className="flex flex-col gap-3 border-t border-border pt-3">
                <h3 className="font-semibold">Trois façons de louer, trois fiscalités</h3>
                <Choix
                  libelle="Ta tranche d'imposition (taux marginal)"
                  options={TRANCHES_PCT.map((t) => ({ valeur: t, libelle: `${t} %` }))}
                  valeur={etat.tmi}
                  onChange={(v) => maj({ tmi: v })}
                />
                <p className="-mt-1 text-[13px] text-muted">
                  C&apos;est le taux de ta dernière tranche, indiqué sur ton avis d&apos;impôt. Pas imposable : choisis 0 %.
                </p>
                <dl className="flex flex-col">
                  {regimes.map((r) => (
                    <div key={r.regime} className="flex justify-between gap-3 border-t border-border py-2.5 text-sm first:border-0 first:pt-0">
                      <dt>
                        <p className="font-semibold">
                          {NOMS_REGIMES[r.regime]}
                          {r.regime === "bailleur" && <BadgeAVerifier />}
                        </p>
                        <p className="text-[13px] text-muted">
                          {r.regime === "bailleur"
                            ? `Loyer ${NIVEAUX[etat.niveau].toLowerCase()}, amortissement ${formatEuros(Math.round(r.amortissementAnnuel))}/an, 9 ans de location`
                            : r.regime === "vide"
                            ? r.option === "micro"
                              ? "Micro-foncier, le plus avantageux ici"
                              : "Réel, le plus avantageux ici"
                            : r.option === "micro"
                              ? "Micro-BIC, le plus avantageux ici"
                              : "Réel avec amortissement, le plus avantageux ici"}
                        </p>
                        <p className="text-[13px] text-muted">
                          {impotsTotal(r) >= 0 ? "Impôts sur 10 ans" : "Économie d'impôt sur 10 ans"} :{" "}
                          {formatEuros(centaine(Math.abs(impotsTotal(r))))}
                          {r.regime === "lmnp" ? ` · mobilier ${formatEuros(r.mobilier)}` : ""}
                        </p>
                      </dt>
                      <dd className="shrink-0 text-right whitespace-nowrap">
                        <p className="text-[13px] text-muted">gain à 10 ans</p>
                        <p className={`font-display text-lg font-bold tabular-nums ${r.gainNet(10) >= 0 ? "text-accent" : "text-data-orange"}`}>
                          {r.gainNet(10) >= 0 ? "+" : "−"}{formatEuros(centaine(Math.abs(r.gainNet(10))))}
                        </p>
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="text-[13px] text-muted">
                  Scénario central, revente à 10 ans, impôt sur la plus-value compris. Le loyer meublé est supposé égal au loyer vide : en
                  vrai il est souvent un peu plus haut. Détail année par année dans les projections.
                </p>
                <AvertissementBailleur bien={etat.bien} />
              </div>
              <BoutonLien href={`/projections/${requete}`} className="w-full">
                Voir les rendements sur 1, 5 et 10 ans
              </BoutonLien>
            </Carte>
          )}

          <Carte className="flex flex-col gap-2">
            <h2 className="font-semibold">Tu achètes à deux ?</h2>
            {etat.duo ? (
              <>
                <Curseur libelle="Ta part du bien" {...BORNES.part} valeur={etat.part} suffixe=" %" onChange={(v) => maj({ part: v })} />
                <p className="text-[13px] text-muted">L&apos;autre : {100 - etat.part} %</p>
                <p className="text-sm">
                  Si vous revendez dans {HORIZON_REVENTE} ans (prix +{pct(baremes.scenarios.central.croissancePrixAnnuelle)} par an), il
                  reste {formatEuros(centaine(valeurNetteRevente))} une fois le prêt remboursé. Ta part :{" "}
                  <span className="font-semibold text-accent">{formatEuros(centaine((valeurNetteRevente * etat.part) / 100))}</span>.
                </p>
                <p className="text-[13px] text-muted">Avant frais de revente et impôts éventuels.</p>
              </>
            ) : (
              <p className="text-sm text-muted">
                Choisis « À deux » dans{" "}
                <a href={`/simulateur/${requete}`} className="text-accent hover:text-accent-hover">
                  ta situation
                </a>{" "}
                : vos revenus s&apos;additionnent et tu règles ici la part de chacun.
              </p>
            )}
          </Carte>

          <CarteCommunes
            budget={prix}
            bien={etat.bien}
            departement={etat.departement}
            commune={etat.communeCarte}
            type={etat.typeCarte}
            onChange={maj}
          />

          <Partage etat={etat} prix={prix} />

          {!loc && (
            <BoutonLien href={`/projections/${requete}`} variante="secondaire" className="w-full">
              Et si tu le louais ? Projections et stress tests
            </BoutonLien>
          )}
          <Mention />
        </div>
      </div>
    </div>
  );
}

/** Impôts sur les loyers des 10 ans + impôt sur la plus-value à la revente (négatif = économie). */
const impotsTotal = (r: ReturnType<typeof projectionApresImpots>) =>
  r.annees.slice(1).reduce((t, a) => t + a.impot, 0) + r.annees[r.annees.length - 1].impotPlusValue;

function Ligne({ l, v, puce, alerte = false }: { l: string; v: string; puce?: string; alerte?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 ${alerte ? "text-data-orange" : ""}`}>
      <dt>
        {puce && <span className={`mr-2 inline-block size-[9px] rounded-full ${puce}`} aria-hidden="true" />}
        {l}
      </dt>
      <dd className="tabular-nums">{v}</dd>
    </div>
  );
}

function IconeAlerte() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" className="mt-0.5 shrink-0 stroke-data-orange" strokeWidth="2" aria-hidden="true">
      <path d="M11 3 2 19h18L11 3Z" />
      <path d="M11 9v4M11 16h.01" />
    </svg>
  );
}
