"use client";

import { motion, useReducedMotion } from "framer-motion";
import { EASE_SEUIL, NombreAnime } from "./motion";

/** Anneau de score sur 100 : l'arc se dessine (≈ 1,4 s), coupé si prefers-reduced-motion. */
export function Jauge({ score, libelle }: { score: number; libelle: string }) {
  const reduit = useReducedMotion();
  const r = 48;
  const tour = 2 * Math.PI * r;
  const part = Math.max(0, Math.min(100, score)) / 100;
  return (
    <div className="relative size-[110px] shrink-0">
      <svg width="110" height="110" viewBox="0 0 110 110" role="img" aria-label={`${libelle} : ${score} sur 100`}>
        <circle cx="55" cy="55" r={r} fill="none" className="stroke-track" strokeWidth="10" />
        <motion.circle
          cx="55"
          cy="55"
          r={r}
          fill="none"
          className="stroke-accent"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={tour}
          transform="rotate(-90 55 55)"
          initial={{ strokeDashoffset: tour }}
          animate={{ strokeDashoffset: tour * (1 - part) }}
          transition={reduit ? { duration: 0 } : { duration: 1.4, ease: EASE_SEUIL, delay: 0.3 }}
        />
      </svg>
      <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center font-display text-[30px] font-bold">
        <NombreAnime valeur={score} suffixe="" />
      </span>
    </div>
  );
}
