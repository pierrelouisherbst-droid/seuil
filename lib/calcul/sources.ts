/**
 * Toutes les sources de data/baremes.json, pour la page « comment on calcule » :
 * chaque entrée qui porte une source, avec sa date de vérification, son statut « à vérifier »
 * et son statut « hypothèse de Seuil » (choix assumé, sans source officielle possible)
 * (hérités de l'entrée parente quand elle ne les précise pas).
 */
import brut from "@/data/baremes.json";

export interface SourceBareme {
  /** Chemin lisible : « Credit › Taux endettement max ». */
  chemin: string;
  source: string;
  url?: string;
  verifieLe?: string;
  aVerifier: boolean;
  /** Choix assumé de Seuil, pas un chiffre officiel. */
  hypothese: boolean;
}

type Objet = Record<string, unknown>;
const estObjet = (v: unknown): v is Objet => typeof v === "object" && v !== null && !Array.isArray(v);
const lisible = (cle: string) => {
  const t = cle.replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
};

export function sourcesBaremes(donnees: Objet = brut as Objet): SourceBareme[] {
  const out: SourceBareme[] = [];
  const parcourir = (o: Objet, chemin: string[], herite: { verifieLe?: string; aVerifier: boolean; hypothese: boolean; url?: string }) => {
    const ici = {
      verifieLe: typeof o.verifie_le === "string" ? o.verifie_le : herite.verifieLe,
      aVerifier: typeof o.a_verifier === "boolean" ? o.a_verifier : herite.aVerifier,
      hypothese: typeof o.hypothese === "boolean" ? o.hypothese : herite.hypothese,
      url: typeof o.url === "string" ? o.url : herite.url,
    };
    if (typeof o.source === "string" && chemin.length > 0) {
      // une source qui commence par « Hypothèse Seuil » est un choix de Seuil, même sans le drapeau
      const hypothese = ici.hypothese || /^Hypothèses? Seuil/.test(o.source);
      out.push({ chemin: chemin.map(lisible).join(" › "), source: o.source, url: ici.url, verifieLe: ici.verifieLe, aVerifier: ici.aVerifier, hypothese });
    }
    for (const [cle, v] of Object.entries(o)) if (estObjet(v)) parcourir(v, [...chemin, cle], ici);
  };
  parcourir(donnees, [], { aVerifier: false, hypothese: false });
  return out;
}
