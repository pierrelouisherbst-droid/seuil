"use client";

import { motion, useReducedMotion } from "framer-motion";
import { EASE_SEUIL } from "@/components/motion";
import { formatEuros } from "@/lib/calcul";

export interface Serie {
  id: string;
  libelle: string;
  /** Gain net des années 0 à N. */
  valeurs: number[];
  couleur: "stroke-data-orange" | "stroke-accent" | "stroke-data-blue";
  active: boolean;
}

const L = 310;
const H = 170;

/** Courbes du gain net, en SVG fait main. Un tableau caché donne les mêmes chiffres aux lecteurs d'écran. */
export function Graphique({ series }: { series: Serie[] }) {
  const reduit = useReducedMotion();
  const toutes = series.flatMap((s) => s.valeurs).concat(0);
  const bas = Math.min(...toutes);
  const haut = Math.max(...toutes);
  const y = (v: number) => 10 + ((haut - v) / (haut - bas || 1)) * (H - 20);
  const n = series[0].valeurs.length - 1;
  const x = (i: number) => (i / n) * L;
  const chemin = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const annees = [1, 5, 10].filter((a) => a <= n);

  return (
    <figure className="m-0">
      <div className="relative">
      <svg viewBox={`0 0 ${L} ${H}`} preserveAspectRatio="none" className="block h-[170px] w-full overflow-visible" aria-hidden="true">
        <line x1="0" x2={L} y1={y(0)} y2={y(0)} className="stroke-border-strong" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        {[...series]
          .sort((a, b) => Number(a.active) - Number(b.active))
          .map((s) => (
            <motion.path
              key={s.id}
              fill="none"
              className={s.couleur}
              strokeWidth={s.active ? 3.5 : 1.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              initial={reduit ? false : { pathLength: 0, d: chemin(s.valeurs) }}
              animate={{ pathLength: 1, d: chemin(s.valeurs), opacity: s.active ? 1 : 0.45 }}
              transition={{
                pathLength: { duration: 1.6, ease: EASE_SEUIL, delay: 0.2 },
                d: { duration: reduit ? 0 : 0.3, ease: "easeOut" },
                opacity: { duration: reduit ? 0 : 0.2 },
              }}
            />
          ))}
      </svg>
        {/* libellé posé juste au-dessus de la ligne du zéro */}
        <span
          className="absolute left-0 -translate-y-full pb-0.5 text-[11px] text-muted"
          style={{ top: `${(y(0) / H) * 100}%` }}
          aria-hidden="true"
        >
          0 €
        </span>
      </div>
      <div className="flex justify-between text-[11px] text-muted" aria-hidden="true">
        <span>Achat</span>
        <span>5 ans</span>
        <span>10 ans</span>
      </div>
      <table className="sr-only">
        <caption>Gain net selon le scénario</caption>
        <thead>
          <tr>
            <th scope="col">Scénario</th>
            {annees.map((a) => (
              <th key={a} scope="col">
                À {a} an{a > 1 ? "s" : ""}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {series.map((s) => (
            <tr key={s.id}>
              <th scope="row">{s.libelle}</th>
              {annees.map((a) => (
                <td key={a}>{formatEuros(Math.round(s.valeurs[a]))}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
