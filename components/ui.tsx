import Link from "next/link";
import type { ReactNode } from "react";

export const MENTION_INDICATIVE = "Simulation indicative, ce n'est pas un conseil en investissement.";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 text-text no-underline">
      <svg width="30" height="30" viewBox="0 0 30 30" fill="none" className="stroke-accent" strokeWidth="2.2" aria-hidden="true">
        <path d="M7 27V9a8 8 0 0 1 16 0v18" />
        <path d="M3 27h24" />
        <circle cx="19" cy="18" r="1.4" className="fill-accent" />
      </svg>
      <span className="font-display text-2xl font-bold tracking-[-0.5px]">seuil</span>
    </Link>
  );
}

/** Bouton rond « retour » de 44 px, avec un libellé pour les lecteurs d'écran. */
export function Retour({ href, libelle }: { href: string; libelle: string }) {
  return (
    <Link
      href={href}
      aria-label={libelle}
      className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-text transition-colors hover:border-border-strong"
    >
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M11 3 5 9l6 6" />
      </svg>
    </Link>
  );
}

export function Carte({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[20px] border border-border bg-surface p-[18px] ${className}`}>{children}</div>;
}

const styleBouton = {
  principal: "bg-accent text-on-accent hover:brightness-105",
  secondaire: "border border-border-strong text-text hover:border-muted",
};

export function BoutonLien({
  href,
  children,
  variante = "principal",
  className = "",
}: {
  href: string;
  children: ReactNode;
  variante?: keyof typeof styleBouton;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 items-center justify-center rounded-full px-6 py-3.5 text-center font-semibold no-underline transition-[transform,filter] duration-200 hover:-translate-y-0.5 ${styleBouton[variante]} ${className}`}
    >
      {children}
    </Link>
  );
}

export function Mention({ className = "" }: { className?: string }) {
  return <p className={`text-center text-xs text-muted ${className}`}>{MENTION_INDICATIVE}</p>;
}

/** « 2026-12-11 » → « décembre 2026 » */
export function moisAnnee(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
}
