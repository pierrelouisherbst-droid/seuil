"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useId, useMemo, useRef, useState, type PointerEvent as PointerEventReact } from "react";
import { Choix } from "@/components/champs";
import { EASE_SEUIL } from "@/components/motion";
import { moisAnnee } from "@/components/ui";
import {
  DEPARTEMENTS_NOTAIRES,
  baremes,
  etatsCommunes,
  formatEuros,
  formatEurosM2,
  meilleuresCommunes,
  type ClasseSurface,
  type EtatCommune,
  type FichierDvf,
  type FichierLoyers,
  type TypeLogement,
} from "@/lib/calcul";
import { chargerContours, chargerDepartements, chargerLoyers, chargerPrixDepartement, normaliser, type FichierContours } from "@/lib/annonce/donnees";

const ZOOMS = [1, 2, 4, 8];
const pct = (v: number) => new Intl.NumberFormat("fr-FR", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v);

const REMPLISSAGE: Record<ClasseSurface, string> = {
  grand: "fill-accent",
  moyen: "fill-carte-moyen",
  petit: "fill-carte-faible",
  sans: "fill-surface-2",
};
const PASTILLE: Record<ClasseSurface, string> = {
  grand: "bg-accent",
  moyen: "bg-carte-moyen",
  petit: "bg-carte-faible",
  sans: "bg-surface-2 border border-border-strong",
};

interface Donnees {
  dep: string;
  contours: FichierContours | null;
  dvf: FichierDvf | null;
  loyers: FichierLoyers | null;
}

interface Vue {
  dep: string;
  zoom: number;
  cx: number;
  cy: number;
}

/**
 * Carte « où acheter » : chaque commune du département colorée selon la surface que le budget
 * permet d'acheter. Tout vient de fichiers statiques ; aucun fond de carte, aucune API.
 */
export function CarteCommunes({
  budget,
  bien,
  departement,
  commune,
  type,
  onChange,
}: {
  budget: number;
  bien: "ancien" | "neuf";
  departement: string;
  commune: string;
  type: TypeLogement;
  onChange: (p: { departement?: string; communeCarte?: string; typeCarte?: TypeLogement }) => void;
}) {
  const reduit = useReducedMotion();
  const idSelect = useId();
  const idRecherche = useId();
  const idListe = useId();
  const idHachures = useId().replace(/:/g, "");
  const [departements, setDepartements] = useState<{ code: string; nom: string }[]>([]);
  const [donnees, setDonnees] = useState<Donnees | null>(null);
  const [vue, setVue] = useState<Vue | null>(null);
  const [recherche, setRecherche] = useState("");

  useEffect(() => {
    let actif = true;
    chargerDepartements().then((d) => actif && setDepartements(d));
    return () => {
      actif = false;
    };
  }, []);

  useEffect(() => {
    let actif = true;
    if (!departement) return;
    Promise.all([chargerContours(departement), chargerPrixDepartement(departement), chargerLoyers(departement)]).then(
      ([contours, dvf, loyers]) => actif && setDonnees({ dep: departement, contours, dvf, loyers }),
    );
    return () => {
      actif = false;
    };
  }, [departement]);

  const pret = donnees && donnees.dep === departement ? donnees : null;
  const contours = pret?.contours ?? null;
  const alsace = DEPARTEMENTS_NOTAIRES.includes(departement);

  const etats = useMemo(
    () => (contours ? etatsCommunes(contours.communes, { type, budget, dvf: pret?.dvf, loyers: pret?.loyers }) : []),
    [contours, type, budget, pret],
  );
  const parCode = useMemo(() => new Map(etats.map((e) => [e.code, e])), [etats]);
  const top = useMemo(() => meilleuresCommunes(etats, 5), [etats]);
  const choisie = parCode.get(commune) ?? null;
  const traceChoisi = contours?.communes.find((c) => c.c === commune) ?? null;

  // Vue (zoom et centre) propre au département affiché.
  const W = contours?.largeur ?? 1000;
  const H = contours?.hauteur ?? 1000;
  const v: Vue = vue && vue.dep === departement ? vue : { dep: departement, zoom: 1, cx: W / 2, cy: H / 2 };
  const borne = (c: number, taille: number, z: number) => Math.min(taille - taille / (2 * z), Math.max(taille / (2 * z), c));
  const regler = (zoom: number, cx = v.cx, cy = v.cy) => setVue({ dep: departement, zoom, cx: borne(cx, W, zoom), cy: borne(cy, H, zoom) });
  const tx = W / 2 - borne(v.cx, W, v.zoom) * v.zoom;
  const ty = H / 2 - borne(v.cy, H, v.zoom) * v.zoom;

  function choisir(code: string, centrer: boolean) {
    onChange({ communeCarte: code });
    const c = contours?.communes.find((x) => x.c === code);
    if (centrer && c) regler(Math.max(v.zoom, 2), c.p[0], c.p[1]);
  }

  // Glisser pour se déplacer quand la carte est zoomée ; un appui sans glisser choisit la commune.
  const svg = useRef<SVGSVGElement>(null);
  const glisse = useRef<{ x: number; y: number; cx: number; cy: number; bouge: boolean } | null>(null);
  function appui(e: PointerEventReact<SVGSVGElement>) {
    glisse.current = { x: e.clientX, y: e.clientY, cx: v.cx, cy: v.cy, bouge: false };
  }
  function deplacement(e: PointerEventReact<SVGSVGElement>) {
    const g = glisse.current;
    if (!g || v.zoom === 1 || !svg.current) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.bouge && Math.hypot(dx, dy) < 6) return;
    if (!g.bouge) svg.current.setPointerCapture(e.pointerId);
    g.bouge = true;
    const unite = Math.max(W, H) / svg.current.getBoundingClientRect().width / v.zoom;
    regler(v.zoom, g.cx - dx * unite, g.cy - dy * unite);
  }
  function relache(e: PointerEventReact<SVGSVGElement>) {
    const g = glisse.current;
    glisse.current = null;
    if (g?.bouge) return;
    const code = (e.target as Element).getAttribute("data-c");
    if (code) choisir(code, false);
  }

  function chercher(valeur: string) {
    setRecherche(valeur);
    const voulu = normaliser(valeur);
    const c = contours?.communes.find((x) => normaliser(x.n) === voulu);
    if (c) {
      choisir(c.c, true);
      setRecherche("");
    }
  }

  const sourcePrix = alsace
    ? "repères des notaires (hypothèse)"
    : pret?.dvf
      ? `ventes réelles DVF, ${moisAnnee(pret.dvf.periode.debut)} à ${moisAnnee(pret.dvf.periode.fin)}`
      : "ventes réelles DVF";

  return (
    <section className="flex flex-col gap-3 rounded-[20px] border border-border bg-surface p-[18px]" aria-labelledby={`${idSelect}-titre`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id={`${idSelect}-titre`} className="font-semibold">
          Où acheter avec ce budget
        </h2>
        <span className="text-xs text-muted">{sourcePrix}</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label htmlFor={idSelect} className="text-sm text-muted">
            Département
          </label>
          <select
            id={idSelect}
            value={departement}
            onChange={(e) => onChange({ departement: e.target.value, communeCarte: "" })}
            className="min-h-12 rounded-[14px] border border-border bg-surface-2 px-3 text-[15px] text-text focus-visible:outline-2 focus-visible:outline-accent"
          >
            <option value="">Choisis un département</option>
            {departements.map((d) => (
              <option key={d.code} value={d.code}>
                {d.code} · {d.nom}
              </option>
            ))}
          </select>
        </div>
        <Choix
          libelle="Type de bien"
          options={[
            { valeur: "appartement", libelle: "Appartement" },
            { valeur: "maison", libelle: "Maison" },
          ]}
          valeur={type}
          onChange={(t) => onChange({ typeCarte: t })}
        />
      </div>

      {!departement && (
        <p className="rounded-2xl bg-sunken p-4 text-sm text-muted">
          Choisis un département : chaque commune prend la couleur de la surface que tes {formatEuros(budget)} permettent d&apos;acheter.
        </p>
      )}

      {departement && !pret && (
        <div className="flex aspect-[4/3] items-center justify-center rounded-2xl bg-sunken text-sm text-muted" role="status">
          Chargement de la carte…
        </div>
      )}

      {pret && !contours && (
        <p className="rounded-2xl border border-data-orange p-4 text-sm" role="status">
          La carte de ce département n&apos;a pas pu être chargée. Vérifie ta connexion et choisis-le de nouveau.
        </p>
      )}

      {contours && (
        <>
          <div className="flex flex-col gap-2">
            <label htmlFor={idRecherche} className="text-sm text-muted">
              Chercher une commune
            </label>
            <input
              id={idRecherche}
              list={idListe}
              value={recherche}
              onChange={(e) => chercher(e.target.value)}
              placeholder={`Une commune du département ${contours.nom}`}
              autoComplete="off"
              className="min-h-12 rounded-[14px] border border-border bg-surface-2 px-3 text-[15px] text-text placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
            />
            <datalist id={idListe}>
              {contours.communes.map((c) => (
                <option key={c.c} value={c.n} />
              ))}
            </datalist>
          </div>

          <motion.div
            key={departement}
            initial={reduit ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduit ? 0 : 0.6, ease: EASE_SEUIL }}
            className="relative overflow-hidden rounded-2xl bg-sunken"
          >
            <svg
              ref={svg}
              viewBox={`-6 -6 ${W + 12} ${H + 12}`}
              className={`block h-auto max-h-[560px] w-full ${v.zoom > 1 ? "cursor-grab touch-none" : "cursor-pointer"}`}
              role="img"
              aria-label={`Carte des communes : ${contours.nom}, colorées selon la surface que ton budget permet d'acheter. Utilise la recherche ou la liste pour choisir une commune au clavier.`}
              onPointerDown={appui}
              onPointerMove={deplacement}
              onPointerUp={relache}
              onPointerCancel={() => (glisse.current = null)}
            >
              <defs>
                <pattern id={idHachures} patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)">
                  <line x1="0" y1="0" x2="0" y2="7" className="stroke-bg" strokeWidth="3" strokeOpacity="0.6" />
                </pattern>
              </defs>
              <g
                style={{
                  transform: `translate(${tx}px, ${ty}px) scale(${v.zoom})`,
                  transformOrigin: "0 0",
                  transition: reduit ? "none" : "transform 0.3s cubic-bezier(.2,.7,.2,1)",
                }}
              >
                {contours.communes.map((c) => {
                  const e = parCode.get(c.c)!;
                  return (
                    <path
                      key={c.c}
                      d={c.d}
                      data-c={c.c}
                      fillRule="evenodd"
                      className={`${REMPLISSAGE[e.classe]} stroke-bg`}
                      strokeWidth="0.6"
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })}
                {contours.communes.map((c) =>
                  parCode.get(c.c)!.estimee ? (
                    <path key={`h${c.c}`} d={c.d} data-c={c.c} fillRule="evenodd" fill={`url(#${idHachures})`} />
                  ) : null,
                )}
                {traceChoisi && (
                  <path d={traceChoisi.d} fill="none" className="stroke-text" strokeWidth="2.5" vectorEffect="non-scaling-stroke" pointerEvents="none" />
                )}
              </g>
            </svg>
            <div className="absolute top-2 right-2 flex flex-col gap-1.5">
              <BoutonZoom
                libelle="Zoomer"
                desactive={v.zoom === ZOOMS[ZOOMS.length - 1]}
                onClick={() => regler(ZOOMS[ZOOMS.indexOf(v.zoom) + 1])}
              >
                +
              </BoutonZoom>
              <BoutonZoom libelle="Dézoomer" desactive={v.zoom === 1} onClick={() => regler(ZOOMS[ZOOMS.indexOf(v.zoom) - 1])}>
                −
              </BoutonZoom>
            </div>
          </motion.div>

          <Legende alsace={alsace} idHachures={idHachures} />

          <div aria-live="polite">
            {choisie ? (
              <DetailCommune e={choisie} budget={budget} type={type} bien={bien} loyers={pret?.loyers ?? null} />
            ) : (
              <p className="text-sm text-muted">Touche une commune pour voir son prix, sa surface et son loyer.</p>
            )}
          </div>

          {top.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">Où ton budget va le plus loin</h3>
              <ol className="flex flex-col gap-1.5">
                {top.map((e, i) => (
                  <li key={e.code}>
                    <button
                      type="button"
                      aria-pressed={e.code === commune}
                      onClick={() => choisir(e.code, true)}
                      className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-[14px] border px-3 text-left text-sm transition-colors duration-200 ${
                        e.code === commune ? "border-accent" : "border-border hover:border-border-strong"
                      }`}
                    >
                      <span>
                        <span className="mr-2 text-muted tabular-nums">{i + 1}.</span>
                        {e.nom}
                      </span>
                      <span className="font-semibold tabular-nums">{Math.round(e.surface!)} m²</span>
                    </button>
                  </li>
                ))}
              </ol>
              <p className="text-xs text-muted">
                {alsace
                  ? "Parmi les communes qui ont leur propre repère publié."
                  : `Parmi les communes avec au moins ${baremes.carte.ventesMinClassement} ventes.`}
              </p>
            </div>
          )}

          <p className="text-xs text-muted">
            Contours : {contours.source}.{pret?.loyers ? ` Loyers : ${pret.loyers.source} (${pret.loyers.jeu}).` : ""}
          </p>
        </>
      )}
    </section>
  );
}

function BoutonZoom({ libelle, desactive, onClick, children }: { libelle: string; desactive: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-label={libelle}
      disabled={desactive}
      onClick={onClick}
      className="flex size-11 items-center justify-center rounded-full border border-border-strong bg-surface text-lg font-semibold text-text transition-colors duration-200 hover:border-muted disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function Legende({ alsace, idHachures }: { alsace: boolean; idHachures: string }) {
  const [bas, haut] = baremes.carte.seuilsSurface;
  const items: [ClasseSurface, string][] = [
    ["grand", `plus de ${haut} m²`],
    ["moyen", `${bas} à ${haut} m²`],
    ["petit", `moins de ${bas} m²`],
    ["sans", alsace ? "pas de repère" : "moins de 5 ventes"],
  ];
  return (
    <ul className="flex flex-wrap gap-x-3.5 gap-y-1.5 text-xs text-muted">
      {items.map(([c, l]) => (
        <li key={c} className="flex items-center gap-1.5">
          <span className={`inline-block size-[11px] rounded-[3px] ${PASTILLE[c]}`} aria-hidden="true" />
          {l}
        </li>
      ))}
      {alsace && (
        <li className="flex items-center gap-1.5">
          <svg width="11" height="11" aria-hidden="true" className="rounded-[3px]">
            <rect width="11" height="11" className="fill-carte-moyen" />
            <rect width="11" height="11" fill={`url(#${idHachures})`} />
          </svg>
          estimation au niveau du secteur ou du département
        </li>
      )}
    </ul>
  );
}

function DetailCommune({
  e,
  budget,
  type,
  bien,
  loyers,
}: {
  e: EtatCommune;
  budget: number;
  type: TypeLogement;
  bien: "ancien" | "neuf";
  loyers: FichierLoyers | null;
}) {
  const r = e.reference;
  const libelleType = type === "maison" ? "maison" : "appartement";
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-surface-2 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-display text-xl font-bold tracking-[-0.5px]">{e.nom}</h3>
        {e.estimee && <span className="rounded-full border border-data-orange px-2.5 py-0.5 text-xs text-data-orange">Repère moins précis</span>}
      </div>

      {r && e.surface !== null ? (
        <p className="text-[15px]">
          Avec {formatEuros(budget)}, environ <span className="font-semibold text-accent tabular-nums">{Math.round(e.surface)} m²</span> en{" "}
          {libelleType}
          {bien === "neuf" ? " (prix de l'ancien : le neuf coûte en général plus cher)" : ""}.
        </p>
      ) : (
        <p className="text-sm">
          {r
            ? "Indique un budget pour voir la surface."
            : DEPARTEMENTS_NOTAIRES.includes(e.code.slice(0, 2)) && type === "maison"
              ? "En Alsace-Moselle, les notaires ne publient un prix au m² que pour les appartements."
              : `Moins de 5 ventes de ${libelleType}s ici : pas assez pour un repère fiable. Regarde les communes voisines.`}
        </p>
      )}

      {r && (
        <dl className="grid grid-cols-2 gap-2.5 text-sm">
          <div>
            <dt className="text-[13px] text-muted">{r.hypothese ? "Repère indicatif (hypothèse)" : "Prix médian"}</dt>
            <dd className="font-semibold tabular-nums">{formatEuros(r.prixM2)}/m²</dd>
          </div>
          <div>
            <dt className="text-[13px] text-muted">{r.hypothese ? "Comparé à" : "Ventes"}</dt>
            <dd className="font-semibold tabular-nums">{r.hypothese ? r.zone : new Intl.NumberFormat("fr-FR").format(r.ventes!)}</dd>
          </div>
        </dl>
      )}
      {r?.hypothese && (
        <details className="text-xs text-muted">
          <summary className="min-h-11 cursor-pointer content-center text-accent">Source : {r.source}, {r.periode}</summary>
          <p className="pt-1">
            En Alsace-Moselle, les ventes ne sont pas publiées commune par commune (livre foncier). Seuil reprend les médianes publiées par
            les notaires{e.estimee ? `, ici celle de « ${r.zone} » faute de chiffre pour la commune` : ""}. C&apos;est une hypothèse, pas le prix
            des ventes de la commune.
          </p>
        </details>
      )}

      {e.loyer && loyers && (
        <div className="flex flex-col gap-1 border-t border-border pt-2 text-sm">
          <p>
            Loyer d&apos;annonce : <span className="font-semibold tabular-nums">{formatEurosM2(e.loyer.m2)}</span> charges comprises
            {e.loyer.niveau === "maille" ? ", estimé sur un groupe de communes voisines" : ""}.
            {e.rendementBrut !== null && (
              <>
                {" "}
                Rendement brut indicatif : <span className="font-semibold tabular-nums">{pct(e.rendementBrut)}</span>.
              </>
            )}
          </p>
          {!e.loyer.fiable && <p className="text-xs text-data-orange">Peu d&apos;annonces ici : ce loyer est à prendre avec prudence.</p>}
          <p className="text-xs text-muted">
            Loyers d&apos;annonce, charges comprises, {loyers.periode} : le rendement affiché est donc un peu optimiste. {loyers.source}.
          </p>
        </div>
      )}
    </div>
  );
}
