"use client";

import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { useEffect, useRef, type ReactNode } from "react";

/** Courbe des maquettes : cubic-bezier(.2,.7,.2,1). */
export const EASE_SEUIL = [0.2, 0.7, 0.2, 1] as const;
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

const auPas = (v: number, pas: number) => Math.round(v / pas) * pas;
const nombre = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

/**
 * Chiffre clé qui défile jusqu'à sa valeur : ≈ 1,3 s au premier affichage,
 * transition courte (0,3 s) quand la valeur change. Coupé si prefers-reduced-motion.
 * La valeur reçue est déjà arrondie pour l'affichage ; `pas` arrondit les valeurs intermédiaires.
 */
export function NombreAnime({
  valeur,
  pas = 1,
  dureeInitiale = 1.3,
  dureeMaj = 0.3,
  suffixe = " €",
}: {
  valeur: number;
  pas?: number;
  dureeInitiale?: number;
  dureeMaj?: number;
  suffixe?: string;
}) {
  const reduit = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useInView(ref, { once: true });
  const mv = useMotionValue(valeur);
  const texte = useTransform(mv, (v) => nombre.format(auPas(v, pas)) + suffixe);
  const dejaAnime = useRef(false);

  useEffect(() => {
    if (reduit) {
      mv.set(valeur);
      return;
    }
    if (!dejaAnime.current) {
      if (!visible) return;
      dejaAnime.current = true;
      mv.set(0);
      const c = animate(mv, valeur, { duration: dureeInitiale, ease: easeOutCubic });
      return () => c.stop();
    }
    const c = animate(mv, valeur, { duration: dureeMaj, ease: "easeOut" });
    return () => c.stop();
  }, [valeur, visible, reduit, mv, dureeInitiale, dureeMaj]);

  return (
    <span ref={ref} className="tabular-nums">
      <motion.span aria-hidden="true">{texte}</motion.span>
      {/* Les lecteurs d'écran lisent directement la valeur finale */}
      <span className="sr-only">{nombre.format(valeur) + suffixe}</span>
    </span>
  );
}

/** Section qui apparaît en douceur au scroll (0,6 s). */
export function Apparition({
  children,
  delai = 0,
  className,
  as = "div",
}: {
  children: ReactNode;
  delai?: number;
  className?: string;
  as?: "div" | "section";
}) {
  const reduit = useReducedMotion();
  const Balise = as === "section" ? motion.section : motion.div;
  // Toujours le même élément côté serveur et côté navigateur (pas d'écart à l'hydratation).
  // Animations réduites : on passe immédiatement à l'état final, sans attendre le scroll.
  const anim = reduit
    ? { animate: { opacity: 1, y: 0 }, transition: { duration: 0 } }
    : {
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, margin: "0px 0px -40px 0px" },
        transition: { duration: 0.6, ease: EASE_SEUIL, delay: delai },
      };
  return (
    <Balise className={className} initial={{ opacity: 0, y: 16 }} {...anim}>
      {children}
    </Balise>
  );
}

/** Barre qui se remplit (transform scaleX, pas de changement de mise en page). */
export function Barre({ part, couleur, delai = 0.4 }: { part: number; couleur: "accent" | "data-blue" | "data-orange"; delai?: number }) {
  const reduit = useReducedMotion();
  const fond = { accent: "bg-accent", "data-blue": "bg-data-blue", "data-orange": "bg-data-orange" }[couleur];
  const largeur = `${Math.max(0, Math.min(1, part)) * 100}%`;
  return (
    <div className="h-2.5 rounded-md bg-track">
      <motion.div
        className={`h-2.5 origin-left rounded-md ${fond}`}
        style={{ width: largeur }}
        initial={{ scaleX: 0 }}
        {...(reduit
          ? { animate: { scaleX: 1 }, transition: { duration: 0 } }
          : { whileInView: { scaleX: 1 }, viewport: { once: true }, transition: { duration: 1.1, ease: EASE_SEUIL, delay: delai } })}
      />
    </div>
  );
}
