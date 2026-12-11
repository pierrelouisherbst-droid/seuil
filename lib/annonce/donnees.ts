/**
 * Chargement des repères de prix dans le navigateur : fichiers JSON statiques du site,
 * aucun appel à une API. Rien de ce que l'utilisateur colle n'est envoyé.
 */
import { DEPARTEMENTS_NOTAIRES, departementDe, type FichierDvf } from "@/lib/calcul";

interface IndexPrix {
  departements: string[];
  noms: Record<string, string[]>;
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

const normaliser = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\bst(e?)\b/g, "saint$1").replace(/[-'’]/g, " ").replace(/\s+/g, " ").trim();

/** Le fichier DVF du département de l'annonce, s'il existe ; trouvé par le code postal ou, à défaut, par le nom. */
export async function chargerDvf(codePostal: string | null, ville: string | null): Promise<FichierDvf | null> {
  const index = await charger<IndexPrix>("/data/communes/prix/index.json");
  if (!index) return null;
  let dep = codePostal ? departementDe(codePostal) : null;
  if (!dep && ville) {
    const codes = index.noms[normaliser(ville)] ?? [];
    const deps = [...new Set(codes.map(departementDe))];
    if (deps.length === 1) dep = deps[0];
  }
  if (!dep || DEPARTEMENTS_NOTAIRES.includes(dep) || !index.departements.includes(dep)) return null;
  return charger<FichierDvf>(`/data/communes/prix/${dep}.json`);
}
