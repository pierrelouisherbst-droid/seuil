/**
 * Chargement des données statiques du site (public/data/communes) dans le navigateur, aucun appel
 * à une API. Rien de ce que l'utilisateur colle ou saisit n'est envoyé.
 */
import { DEPARTEMENTS_NOTAIRES, departementDe, type FichierDvf, type FichierLoyers } from "@/lib/calcul";

interface IndexPrix {
  departements: string[];
  noms: Record<string, string[]>;
}

/** public/data/communes/contours/<dep>.json : tracés déjà projetés par scripts/agreger-carte.mjs. */
export interface FichierContours {
  departement: string;
  nom: string;
  source: string;
  url: string;
  largeur: number;
  hauteur: number;
  communes: { c: string; n: string; d: string; p: [number, number] }[];
}

const cache = new Map<string, Promise<unknown>>();
function charger<T>(chemin: string): Promise<T | null> {
  if (!cache.has(chemin))
    cache.set(
      chemin,
      fetch(chemin)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    );
  return cache.get(chemin) as Promise<T | null>;
}

export const normaliser = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\bst(e?)\b/g, "saint$1").replace(/[-'’]/g, " ").replace(/\s+/g, " ").trim();

/** Prix DVF d'un département ; null pour le 57, le 67 et le 68 (repères des notaires, déjà dans le code). */
export function chargerPrixDepartement(dep: string): Promise<FichierDvf | null> {
  if (DEPARTEMENTS_NOTAIRES.includes(dep)) return Promise.resolve(null);
  return charger<FichierDvf>(`/data/communes/prix/${dep}.json`);
}

export const chargerLoyers = (dep: string) => charger<FichierLoyers>(`/data/communes/loyers/${dep}.json`);
export const chargerContours = (dep: string) => charger<FichierContours>(`/data/communes/contours/${dep}.json`);
export const chargerDepartements = () =>
  charger<{ departements: { code: string; nom: string }[] }>("/data/communes/contours/index.json").then((i) => i?.departements ?? []);

/** Département d'une annonce : par le code postal ou, à défaut, par le nom de la ville s'il est unique. */
export async function departementAnnonce(codePostal: string | null, ville: string | null): Promise<string | null> {
  if (codePostal) return departementDe(codePostal);
  if (!ville) return null;
  const index = await charger<IndexPrix>("/data/communes/prix/index.json");
  const deps = [...new Set((index?.noms[normaliser(ville)] ?? []).map(departementDe))];
  return deps.length === 1 ? deps[0] : null;
}

/** Le fichier DVF du département de l'annonce, s'il existe. */
export async function chargerDvf(codePostal: string | null, ville: string | null): Promise<FichierDvf | null> {
  const dep = await departementAnnonce(codePostal, ville);
  return dep ? chargerPrixDepartement(dep) : null;
}
