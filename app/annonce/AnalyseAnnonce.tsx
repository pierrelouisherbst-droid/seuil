"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useEtatSimulation } from "@/components/etat";
import { Choix } from "@/components/champs";
import { Apparition, EASE_SEUIL } from "@/components/motion";
import { BoutonLien, Carte, Mention, Retour } from "@/components/ui";
import {
  arrondirPrix,
  formatEuros,
  formatEurosM2,
  interdictionLocation,
  prixReference,
  trouverCommune,
  verdictPrix,
  type FichierDvf,
  type FichierLoyers,
} from "@/lib/calcul";
import { extraireAnnonce, type Annonce } from "@/lib/annonce/extraire";
import { chargerDvf, chargerLoyers } from "@/lib/annonce/donnees";
import { encoderEtat } from "@/lib/partage/etat";
import { financerPrix, simuler } from "@/lib/partage/simulation";

/** Valeurs modifiables à l'écran : ce qui a été lu, corrigé ou saisi. null = à compléter. */
interface Saisie {
  prix: number | null;
  surface: number | null;
  pieces: number | null;
  dpe: string | null;
  chargesAnnuelles: number | null;
  taxeFonciere: number | null;
  etage: number | null;
  codePostal: string | null;
  ville: string | null;
  etat: "neuf" | "ancien" | null;
  type: "appartement" | "maison" | null;
}
const depuisAnnonce = (a: Annonce): Saisie =>
  Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v?.valeur ?? null])) as unknown as Saisie;

const EXEMPLE = `Appartement T2 de 48 m², 2e étage avec ascenseur, Lyon 3e (69003). Séjour lumineux, chambre, cuisine équipée. DPE : E. Charges de copropriété 70 €/mois, taxe foncière 820 €. Prix : 215 000 €.`;
const DUREE_SCAN = 1.2;

const pct = (v: number) =>
  new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 0, signDisplay: "exceptZero" }).format(v).replace("-", "−");
const centaine = (v: number) => Math.round(v / 100) * 100;

export default function AnalyseAnnonce() {
  const { etat, requete } = useEtatSimulation();
  const reduit = useReducedMotion();
  const [texte, setTexte] = useState(EXEMPLE);
  const [scan, setScan] = useState(false);
  const [lu, setLu] = useState<Annonce | null>(null);
  const [saisie, setSaisie] = useState<Saisie | null>(null);
  const [dvf, setDvf] = useState<FichierDvf | null>(null);
  const [repereSaisi, setRepereSaisi] = useState<number | null>(null);
  const [loyer, setLoyer] = useState<number | null>(null);
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  const resultats = useRef<HTMLDivElement>(null);

  useEffect(() => () => clearTimeout(minuterie.current), []);

  function analyser() {
    clearTimeout(minuterie.current);
    setScan(true);
    const fin = () => {
      const a = extraireAnnonce(texte);
      setLu(a);
      setSaisie(depuisAnnonce(a));
      setRepereSaisi(null);
      setScan(false);
      requestAnimationFrame(() => resultats.current?.focus());
    };
    if (reduit) fin();
    else minuterie.current = setTimeout(fin, DUREE_SCAN * 1000);
  }

  // Le fichier de prix du département (DVF), chargé quand on connaît le code postal ou la ville.
  const cp = saisie?.codePostal ?? null;
  const ville = saisie?.ville ?? null;
  useEffect(() => {
    let actif = true;
    if (!cp && !ville) return;
    chargerDvf(cp, ville).then((f) => actif && setDvf(f));
    return () => {
      actif = false;
    };
  }, [cp, ville]);

  const typeBien = saisie?.type ?? null;
  const commune = useMemo(() => (cp || ville ? trouverCommune({ codePostal: cp, ville }, { dvf }) : null), [cp, ville, dvf]);
  const reference = useMemo(() => (commune && typeBien ? prixReference(commune.code, typeBien, { dvf }) : null), [commune, typeBien, dvf]);
  const repereM2 = repereSaisi ?? reference?.prixM2 ?? null;

  // Loyer de marché : carte des loyers (ANIL) de la commune, au m², multiplié par la surface.
  const [loyers, setLoyers] = useState<FichierLoyers | null>(null);
  const depCommune = commune?.departement ?? null;
  useEffect(() => {
    let actif = true;
    if (!depCommune) return;
    chargerLoyers(depCommune).then((f) => actif && setLoyers(f));
    return () => {
      actif = false;
    };
  }, [depCommune]);
  const indicateurLoyer =
    commune && typeBien && loyers?.departement === commune.departement ? (loyers.communes[commune.code]?.[typeBien] ?? null) : null;
  const loyerEstime = indicateurLoyer && saisie?.surface ? Math.round((indicateurLoyer.m2 * saisie.surface) / 10) * 10 : null;
  const loyerRetenu = loyer ?? loyerEstime;

  const s = useMemo(() => simuler(etat), [etat]);
  const maj = (p: Partial<Saisie>) => setSaisie((x) => (x ? { ...x, ...p } : x));

  const verdict =
    saisie?.prix && saisie.surface && repereM2
      ? verdictPrix({ prix: saisie.prix, surface: saisie.surface, repereM2, precision: repereSaisi ? "fine" : (reference?.precision ?? "fine") })
      : null;

  const etatBien = saisie?.etat ?? etat.bien;
  const financement = saisie?.prix ? financerPrix({ ...etat, bien: etatBien }, s, saisie.prix) : null;
  const coutHabiter =
    financement && saisie ? financement.mensualite + (saisie.chargesAnnuelles ?? 0) / 12 + (saisie.taxeFonciere ?? 0) / 12 : null;
  const budget = arrondirPrix(s.prix.prix);

  const lien = saisie?.prix
    ? `/resultat/${encoderEtat({
        ...etat,
        prixAnnonce: saisie.prix,
        bien: etatBien,
        taxeFonciere: saisie.taxeFonciere ?? etat.taxeFonciere,
        copropriete: saisie.chargesAnnuelles ?? etat.copropriete,
        loyer: loyerRetenu ?? etat.loyer,
        departement: commune?.departement ?? etat.departement,
        communeCarte: commune && commune.code.length === 5 ? commune.code : etat.communeCarte,
        typeCarte: typeBien ?? etat.typeCarte,
      })}`
    : null;

  return (
    <div className="mx-auto w-full max-w-[1100px] px-5 pt-5 pb-8 md:px-8 lg:pt-8">
      <div className="flex items-center gap-3">
        <Retour href={`/${requete}`} libelle="Retour à l'accueil" />
        <span className="text-sm text-muted">J&apos;ai trouvé un bien</span>
      </div>
      <h1 className="mt-[18px] font-display text-[32px] leading-[1.08] font-bold tracking-[-1px] lg:text-[44px]">
        Colle l&apos;annonce, on l&apos;analyse
      </h1>

      <div className="mt-[18px] grid gap-[18px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start lg:gap-8">
        <div className="flex flex-col gap-3 lg:sticky lg:top-6">
          <label htmlFor="texte-annonce" className="text-sm text-muted">
            Texte de l&apos;annonce
          </label>
          <div className="relative overflow-hidden rounded-[20px] border border-border bg-surface">
            <textarea
              id="texte-annonce"
              value={texte}
              onChange={(e) => setTexte(e.target.value)}
              rows={9}
              className="block w-full resize-y bg-transparent p-[18px] text-[15px] leading-relaxed text-text outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent"
              placeholder="Copie tout le texte de l'annonce ici."
            />
            {scan && !reduit && (
              <motion.span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-accent shadow-[0_0_14px_2px_var(--color-accent)]"
                initial={{ y: 0 }}
                animate={{ y: ["0%", "7000%", "0%"] }}
                transition={{ duration: 1.6, ease: "easeInOut", repeat: Infinity }}
              />
            )}
          </div>
          <button
            type="button"
            onClick={analyser}
            disabled={scan || !texte.trim()}
            className="min-h-12 rounded-full bg-accent px-6 font-semibold text-on-accent transition-[filter] hover:brightness-105 disabled:opacity-60"
          >
            {scan ? "Analyse en cours…" : lu ? "Relancer l'analyse" : "Analyser l'annonce"}
          </button>
          <p className="text-[13px] text-muted">
            On lit seulement le texte que tu colles, directement dans ton navigateur : rien n&apos;est envoyé, rien n&apos;est récupéré sur les
            sites d&apos;annonces ni conservé.
          </p>
        </div>

        <div ref={resultats} tabIndex={-1} className="flex flex-col gap-[18px] outline-none" aria-live="polite">
          {!saisie && !scan && (
            <Carte className="text-sm text-muted">
              Colle une annonce et lance l&apos;analyse : on y cherche le prix, la surface, le nombre de pièces, le DPE, les charges, la taxe
              foncière, l&apos;étage, la ville et si c&apos;est du neuf. Ce qu&apos;on ne trouve pas, on te le demande.
            </Carte>
          )}

          {saisie && lu && (
            <>
              <Apparition>
                <VerdictCarte
                  saisie={saisie}
                  verdict={verdict}
                  reference={reference}
                  repereM2={repereM2}
                  repereSaisi={repereSaisi}
                  setRepereSaisi={setRepereSaisi}
                  communeNom={commune?.nom ?? null}
                />
              </Apparition>

              <Apparition delai={0.1}>
                <Carte className="flex flex-col gap-3">
                  <h2 className="font-semibold">Ce qu&apos;on a lu dans l&apos;annonce</h2>
                  <p className="-mt-1 text-[13px] text-muted">Tout est modifiable. Les cases en orange n&apos;ont pas été trouvées : complète-les.</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <ChampNombre libelle="Prix" suffixe="€" valeur={saisie.prix} lu={lu.prix?.extrait} onChange={(v) => maj({ prix: v })} />
                    <ChampNombre libelle="Surface" suffixe="m²" decimales valeur={saisie.surface} lu={lu.surface?.extrait} onChange={(v) => maj({ surface: v })} />
                    <ChampNombre libelle="Pièces" valeur={saisie.pieces} lu={lu.pieces?.extrait} onChange={(v) => maj({ pieces: v })} />
                    <ChampDpe valeur={saisie.dpe} lu={lu.dpe?.extrait} onChange={(v) => maj({ dpe: v })} />
                    <ChampNombre
                      libelle="Charges de copropriété"
                      suffixe="€/an"
                      valeur={saisie.chargesAnnuelles}
                      lu={lu.chargesAnnuelles?.extrait}
                      aVerifier={lu.chargesAnnuelles?.aVerifier && saisie.chargesAnnuelles === lu.chargesAnnuelles.valeur}
                      facultatif={saisie.type === "maison"}
                      onChange={(v) => maj({ chargesAnnuelles: v })}
                    />
                    <ChampNombre libelle="Taxe foncière" suffixe="€/an" valeur={saisie.taxeFonciere} lu={lu.taxeFonciere?.extrait} onChange={(v) => maj({ taxeFonciere: v })} />
                    {saisie.type !== "maison" && (
                      <ChampNombre libelle="Étage (0 = rez-de-chaussée)" valeur={saisie.etage} lu={lu.etage?.extrait} onChange={(v) => maj({ etage: v })} />
                    )}
                    <ChampTexte libelle="Code postal" valeur={saisie.codePostal} lu={lu.codePostal?.extrait} onChange={(v) => maj({ codePostal: /^\d{5}$/.test(v) ? v : v || null })} />
                    <ChampTexte libelle="Ville" valeur={saisie.ville} lu={lu.ville?.extrait} onChange={(v) => maj({ ville: v || null })} />
                  </div>
                  <Choix
                    libelle={saisie.type ? "Type de bien" : "Type de bien (à compléter)"}
                    options={[
                      { valeur: "appartement", libelle: "Appartement" },
                      { valeur: "maison", libelle: "Maison" },
                    ]}
                    valeur={saisie.type ?? ("" as "appartement")}
                    onChange={(v) => maj({ type: v })}
                  />
                  <Choix
                    libelle={saisie.etat ? "Neuf ou ancien" : "Neuf ou ancien (à compléter : il change les frais de notaire)"}
                    options={[
                      { valeur: "ancien", libelle: "Ancien" },
                      { valeur: "neuf", libelle: "Neuf" },
                    ]}
                    valeur={saisie.etat ?? ("" as "ancien")}
                    onChange={(v) => maj({ etat: v })}
                  />
                </Carte>
              </Apparition>

              {interdictionLocation(saisie.dpe) && <AlerteDpe dpe={saisie.dpe!} annee={interdictionLocation(saisie.dpe)!} />}

              {financement && coutHabiter !== null && saisie.prix && (
                <Apparition delai={0.2}>
                  <div className="grid grid-cols-2 gap-2.5">
                    <Carte className="flex flex-col">
                      <p className="text-[13px] text-muted">Si tu y habites</p>
                      <p className="font-display text-[26px] font-bold tabular-nums">
                        {formatEuros(Math.round(coutHabiter))}
                        <span className="text-sm font-normal text-muted"> /mois</span>
                      </p>
                      <p className="text-xs text-muted">prêt, assurance, charges et taxe foncière, avec ton apport de {formatEuros(etat.apport)}</p>
                    </Carte>
                    <Carte className="flex flex-col gap-1">
                      <p className="text-[13px] text-muted">Si tu le loues</p>
                      <p className="font-display text-[26px] font-bold tabular-nums">
                        {loyerRetenu
                          ? new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 1 }).format((loyerRetenu * 12) / saisie.prix)
                          : "—"}
                      </p>
                      <ChampNombre libelle="Loyer espéré (€/mois)" valeur={loyerRetenu} facultatif compact onChange={setLoyer} />
                      <p className="text-xs text-muted">
                        {loyer === null && loyerEstime && indicateurLoyer && loyers
                          ? `rendement brut, loyer estimé avec la carte des loyers (${formatEurosM2(indicateurLoyer.m2)}${
                              indicateurLoyer.niveau === "maille" ? ", estimé sur les communes voisines" : ""
                            }). C'est un loyer d'annonce charges comprises : un peu optimiste. ${loyers.source}.`
                          : "rendement brut. Mets le loyer que tu espères."}
                      </p>
                    </Carte>
                  </div>
                </Apparition>
              )}

              {saisie.prix && (
                <div
                  className={`flex items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-sm ${
                    saisie.prix <= budget && !financement?.depasse ? "border-accent" : "border-data-orange"
                  }`}
                >
                  <span>Dans ton budget de {formatEuros(budget)} ?</span>
                  <span className={`font-semibold ${saisie.prix <= budget && !financement?.depasse ? "text-accent" : "text-data-orange"}`}>
                    {saisie.prix <= budget && !financement?.depasse ? "Oui" : `Non, ${formatEuros(centaine(saisie.prix - budget))} de trop`}
                  </span>
                </div>
              )}
              {lien ? (
                <BoutonLien href={lien} className="w-full">
                  Simuler ce bien en détail
                </BoutonLien>
              ) : (
                <p className="text-sm text-data-orange">Indique le prix pour simuler ce bien.</p>
              )}
              <Mention />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function VerdictCarte({
  saisie,
  verdict,
  reference,
  repereM2,
  repereSaisi,
  setRepereSaisi,
  communeNom,
}: {
  saisie: Saisie;
  verdict: ReturnType<typeof verdictPrix> | null;
  reference: ReturnType<typeof prixReference>;
  repereM2: number | null;
  repereSaisi: number | null;
  setRepereSaisi: (v: number | null) => void;
  communeNom: string | null;
}) {
  const reduit = useReducedMotion();
  const titres = { "bonne-affaire": "En dessous du marché", "au-prix": "Au prix du marché", "trop-cher": "Au-dessus du marché" } as const;
  const moinsPrecis = reference && reference.niveau !== "commune" && repereSaisi === null;
  // position du repère sur la bande : −30 % à gauche, +30 % à droite
  const position = verdict ? Math.min(1, Math.max(0, (verdict.ecart + 0.3) / 0.6)) : 0.5;

  return (
    <Carte className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm text-muted">Verdict sur le prix</h2>
        {moinsPrecis && <span className="rounded-full border border-data-orange px-2.5 py-0.5 text-xs font-semibold text-data-orange">Repère moins précis</span>}
      </div>

      {verdict ? (
        <>
          <p className={`font-display text-[26px] leading-tight font-bold ${verdict.verdict === "trop-cher" ? "text-data-orange" : "text-accent"}`}>
            {titres[verdict.verdict]}
          </p>
          <p className="text-sm">
            {formatEuros(Math.round(verdict.prixM2))}/m² contre {formatEuros(Math.round(repereM2!))}/m², soit {pct(verdict.ecart)}.
            {verdict.marge > 0 && verdict.verdict !== "au-prix" && ` Environ ${formatEuros(centaine(verdict.marge))} de marge de négociation.`}
            {verdict.verdict === "bonne-affaire" && " Regarde pourquoi : travaux, DPE, étage, quartier…"}
          </p>
          <div className="relative overflow-x-clip pt-1" aria-hidden="true">
            <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-md">
              <span className="flex-1 bg-accent" />
              <span className="flex-1 bg-text/70" />
              <span className="flex-1 bg-data-orange" />
            </div>
            <motion.div
              className="absolute inset-x-0 -top-0.5"
              initial={{ x: "50%" }}
              animate={{ x: `${position * 100}%` }}
              transition={reduit ? { duration: 0 } : { duration: 1.2, ease: EASE_SEUIL, delay: 0.2 }}
            >
              <span className="block h-5 w-1 -translate-x-1/2 rounded-full bg-text shadow-[0_0_0_3px_var(--color-surface)]" />
            </motion.div>
          </div>
          <div className="flex justify-between text-xs text-muted">
            <span>Bonne affaire</span>
            <span>Au prix (±{Math.round(verdict.tolerance * 100)} %)</span>
            <span>Trop cher</span>
          </div>
        </>
      ) : (
        <p className="text-sm">
          {!saisie.prix || !saisie.surface
            ? "Il faut le prix et la surface pour juger le prix."
            : "Pas de prix de référence pour cette commune : indique-le ci-dessous pour avoir le verdict."}
        </p>
      )}

      <ChampNombre
        libelle={
          reference?.hypothese && repereSaisi === null
            ? "Repère indicatif (hypothèse), €/m²"
            : `Prix de référence, €/m²${repereSaisi !== null ? " (ta valeur)" : ""}`
        }
        valeur={repereM2}
        onChange={(v) => setRepereSaisi(v)}
        compact
      />
      {repereSaisi !== null && reference && (
        <button type="button" onClick={() => setRepereSaisi(null)} className="self-start text-[13px] text-accent hover:text-accent-hover">
          Revenir au repère ({formatEuros(reference.prixM2)}/m²)
        </button>
      )}

      {reference && repereSaisi === null ? (
        <div className="text-[13px] text-muted">
          <p>
            Comparé au prix médian {reference.hypothese ? "publié pour" : "des ventes de"} <span className="text-text">{reference.zone}</span>
            {reference.niveau !== "commune" && communeNom && communeNom !== reference.zone ? ` (pas de chiffre pour ${communeNom})` : ""}.
          </p>
          <p>
            Source : {reference.source}, {reference.periode}
            {reference.ventes ? `, ${reference.ventes.toLocaleString("fr-FR")} ventes` : ""}.
          </p>
          {reference.hypothese ? (
            <details className="mt-1">
              <summary className="min-h-11 cursor-pointer content-center text-accent">Pourquoi « hypothèse » ?</summary>
              <p className="mt-1">
                Hypothèse : repère indicatif tiré des publications des notaires (Source : Notaires de France – Notaires Alsace Moselle,{" "}
                {reference.periode}). Ce n&apos;est pas le prix des ventes de ta commune. En Alsace-Moselle, les ventes ne sont pas publiées
                commune par commune (livre foncier). Si un agent ou un notaire t&apos;a donné les prix récents du quartier, mets-les à la place.
              </p>
            </details>
          ) : (
            <p>Prix au m² médian des {saisie.type === "maison" ? "maisons" : "appartements"} vendus, hors ventes sur plan (neuf).</p>
          )}
          {saisie.etat === "neuf" && <p className="mt-1">Le repère concerne l&apos;ancien : le neuf se vend en général plus cher.</p>}
        </div>
      ) : (
        !reference && (
          <p className="text-[13px] text-muted">
            {saisie.type === "maison" && communeNom && /^(57|67|68)/.test(saisie.codePostal ?? "")
              ? "En Alsace-Moselle, les notaires ne publient un prix au m² que pour les appartements. "
              : !saisie.codePostal && !saisie.ville
                ? "Indique la ville ou le code postal. "
                : "Pas assez de ventes publiées pour donner un repère ici. "}
            Tu peux mettre un prix au m² donné par un agent ou un notaire.
          </p>
        )
      )}
    </Carte>
  );
}

function AlerteDpe({ dpe, annee }: { dpe: string; annee: string }) {
  const an = annee.slice(0, 4);
  const deja = new Date(annee) <= new Date();
  return (
    <section className="flex gap-3 rounded-2xl border border-data-orange bg-surface p-4 text-sm">
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" className="mt-0.5 shrink-0 stroke-data-orange" strokeWidth="2" aria-hidden="true">
        <path d="M11 3 2 19h18L11 3Z" />
        <path d="M11 9v4M11 16h.01" />
      </svg>
      <div>
        <p className="font-semibold">DPE {dpe} : à surveiller</p>
        <p className="mt-0.5 text-muted">
          {deja
            ? `Un logement classé ${dpe} ne peut plus être mis en location depuis ${an}. Pour le louer, il faut d'abord des travaux de rénovation énergétique.`
            : `Il ne pourra plus être mis en location à partir de ${an}. Si tu veux le louer, prévois des travaux d'isolation d'ici là.`}{" "}
          Calendrier de la France métropolitaine.
        </p>
      </div>
    </section>
  );
}

function Cadre({ libelle, manque, aide, id, children }: { libelle: string; manque: boolean; aide?: ReactNode; id: string; children: ReactNode }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 rounded-[14px] border bg-surface-2 p-2.5 ${manque ? "border-data-orange" : "border-border"}`}>
      <label htmlFor={id} className="text-xs text-muted">
        {libelle}
        {manque && <span className="text-data-orange"> · à compléter</span>}
      </label>
      {children}
      {aide}
    </div>
  );
}

function ChampNombre({
  libelle,
  valeur,
  onChange,
  suffixe,
  lu,
  decimales = false,
  facultatif = false,
  aVerifier = false,
  compact = false,
}: {
  libelle: string;
  valeur: number | null;
  onChange: (v: number | null) => void;
  suffixe?: string;
  lu?: string;
  decimales?: boolean;
  facultatif?: boolean;
  aVerifier?: boolean;
  compact?: boolean;
}) {
  const id = useId();
  const champ = (
    <div className="flex items-baseline gap-1">
      <input
        id={id}
        type="number"
        inputMode={decimales ? "decimal" : "numeric"}
        step={decimales ? "0.1" : "1"}
        min={0}
        value={valeur ?? ""}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        className="min-h-11 w-full min-w-0 rounded-lg bg-bg px-2.5 font-semibold tabular-nums text-text outline-none focus-visible:ring-2 focus-visible:ring-accent"
      />
      {suffixe && <span className="shrink-0 text-xs text-muted">{suffixe}</span>}
    </div>
  );
  if (compact)
    return (
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-xs text-muted">
          {libelle}
        </label>
        {champ}
      </div>
    );
  return (
    <Cadre
      id={id}
      libelle={libelle}
      manque={valeur === null && !facultatif}
      aide={
        aVerifier ? (
          <span className="text-xs text-data-orange">Par an ou par mois ? Vérifie.</span>
        ) : lu ? (
          <span className="truncate text-xs text-muted" title={lu}>
            lu : « {lu} »
          </span>
        ) : null
      }
    >
      {champ}
    </Cadre>
  );
}

function ChampTexte({ libelle, valeur, onChange, lu }: { libelle: string; valeur: string | null; onChange: (v: string) => void; lu?: string }) {
  const id = useId();
  return (
    <Cadre id={id} libelle={libelle} manque={valeur === null} aide={lu ? <span className="truncate text-xs text-muted" title={lu}>lu : « {lu} »</span> : null}>
      <input
        id={id}
        type="text"
        value={valeur ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-11 w-full min-w-0 rounded-lg bg-bg px-2.5 font-semibold text-text outline-none focus-visible:ring-2 focus-visible:ring-accent"
      />
    </Cadre>
  );
}

function ChampDpe({ valeur, onChange, lu }: { valeur: string | null; onChange: (v: string | null) => void; lu?: string }) {
  const id = useId();
  return (
    <Cadre id={id} libelle="DPE" manque={valeur === null} aide={lu ? <span className="truncate text-xs text-muted" title={lu}>lu : « {lu} »</span> : null}>
      <select
        id={id}
        value={valeur ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        className="min-h-11 w-full rounded-lg bg-bg px-2 font-semibold text-text outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <option value="">—</option>
        {"ABCDEFG".split("").map((l) => (
          <option key={l} value={l}>
            {l}
          </option>
        ))}
      </select>
    </Cadre>
  );
}
