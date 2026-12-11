/**
 * Adresse publique du site et métadonnées communes (référencement, aperçu de lien).
 * L'adresse de référence d'une page n'a jamais de paramètres : une simulation partagée
 * contient des revenus, elle ne doit pas être indexée sous sa propre adresse.
 */
import type { Metadata } from "next";
import site from "@/data/site.json";

export const URL_SITE = site.url;

export const DESCRIPTION_SITE =
  "Capacité d'emprunt aux taux du jour, frais et projections sur 10 ans. Sans compte, sans inscription : rien n'est stocké.";

/** Pages publiques, dans l'ordre du plan du site. */
export const PAGES_PUBLIQUES = [
  "/",
  "/simulateur/",
  "/apport/",
  "/annonce/",
  "/resultat/",
  "/projections/",
  "/comment-on-calcule/",
  "/mentions-legales/",
] as const;

export type PagePublique = (typeof PAGES_PUBLIQUES)[number];

/** Aperçu de lien commun : repris par chaque page, car Next ne fusionne pas openGraph entre layout et page. */
export const APERCU_LIEN = {
  type: "website",
  locale: "fr_FR",
  siteName: "Seuil",
  images: [{ url: "/og.png", width: 1200, height: 630, alt: "Seuil : combien tu peux vraiment acheter" }],
} satisfies Metadata["openGraph"];

/** Titre, description et adresse de référence d'une page. */
export function metaPage(chemin: PagePublique, titre: string, description: string = DESCRIPTION_SITE): Metadata {
  return {
    title: titre,
    description,
    alternates: { canonical: chemin },
    openGraph: { ...APERCU_LIEN, title: titre, description, url: chemin },
  };
}
