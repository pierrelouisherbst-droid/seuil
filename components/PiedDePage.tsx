import Link from "next/link";
import { baremes } from "@/lib/calcul";

/** Sources citées sur toutes les pages (CLAUDE.md). */
export function PiedDePage() {
  return (
    <footer className="mx-auto w-full max-w-[1100px] border-t border-border px-5 py-6 text-xs text-muted md:px-8">
      <p className="font-semibold text-text">Sources</p>
      <ul className="mt-1.5 flex flex-col gap-1">
        <li>Taux d&apos;intérêt, taux d&apos;usure, règles d&apos;endettement et fiscalité : data/baremes.json, chaque valeur avec sa source (mis à jour le {baremes.majGlobale}).</li>
        <li>Prix de vente : DVF (demandes de valeurs foncières), DGFiP, data.gouv.fr, Licence Ouverte 2.0. Aucune vente individuelle n&apos;est affichée.</li>
        <li>Bas-Rhin, Haut-Rhin, Moselle : repères indicatifs tirés des publications de Notaires de France – Notaires Alsace Moselle (hypothèse).</li>
        <li>
          Loyers : « Carte des loyers » 2025, ministère du Logement, Licence Ouverte 2.0. Estimations ANIL, à partir des données du Groupe
          SeLoger et de leboncoin. Loyers d&apos;annonce charges comprises, extraits en décembre 2026.
        </li>
        <li>Contours des communes : Etalab, contours administratifs (IGN Admin Express), Licence Ouverte 2.0.</li>
      </ul>
      <p className="mt-3">Simulation indicative, ce n&apos;est pas un conseil en investissement. Rien de ce que tu saisis n&apos;est envoyé ni conservé.</p>
      <nav aria-label="Informations" className="mt-3 flex flex-wrap gap-x-5">
        <Link href="/comment-on-calcule/" className="inline-flex min-h-11 items-center text-accent hover:text-accent-hover">
          Comment on calcule
        </Link>
        <Link href="/mentions-legales/" className="inline-flex min-h-11 items-center text-accent hover:text-accent-hover">
          Mentions légales
        </Link>
      </nav>
    </footer>
  );
}
