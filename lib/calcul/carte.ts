/**
 * Carte « où acheter » : pour chaque commune d'un département, la surface que le budget permet
 * d'acheter, le repère de prix utilisé et le loyer d'annonce. Fonctions pures, sans React.
 */
import { baremes } from "./baremes";
import { prixReference, type DonneesAlsace, type FichierDvf, type ReferencePrix, type TypeLogement } from "./prixReference";

export interface IndicateurLoyer {
  /** Loyer d'annonce au m², charges comprises, logement non meublé. */
  m2: number;
  /** « commune » : estimé dans la commune ; « maille » : sur un groupe de communes voisines. */
  niveau: "commune" | "maille";
  /** Faux sous 30 annonces dans la commune ou avec un R² sous 0,5 (guide de l'ANIL). */
  fiable: boolean;
}

/** Fichier public/data/communes/loyers/<dep>.json produit par scripts/agreger-carte.mjs. */
export interface FichierLoyers {
  departement: string;
  source: string;
  jeu: string;
  url: string;
  periode: string;
  precisions: string;
  communes: Record<string, Partial<Record<TypeLogement, IndicateurLoyer | null>>>;
}

export type ClasseSurface = "sans" | "petit" | "moyen" | "grand";

export interface EtatCommune {
  code: string;
  nom: string;
  reference: ReferencePrix | null;
  /** Surface achetable en m² (budget ÷ prix au m²), null sans repère ou sans budget. */
  surface: number | null;
  classe: ClasseSurface;
  /** Repère qui n'est pas celui de la commune (secteur ou département, Alsace-Moselle) : dessiné en hachures. */
  estimee: boolean;
  loyer: IndicateurLoyer | null;
  /** Loyer × 12 ÷ prix au m² : brut, et un peu optimiste (loyers d'annonce, charges comprises). */
  rendementBrut: number | null;
}

interface Sources {
  type: TypeLogement;
  /** Prix maximum du bien (frais de notaire déjà déduits). */
  budget: number;
  dvf?: FichierDvf | null;
  notaires?: DonneesAlsace;
  loyers?: FichierLoyers | null;
}

export function classeSurface(surface: number | null, seuils: [number, number] = baremes.carte.seuilsSurface): ClasseSurface {
  if (surface === null) return "sans";
  return surface >= seuils[1] ? "grand" : surface >= seuils[0] ? "moyen" : "petit";
}

export function etatCommune({ code, nom, ...s }: Sources & { code: string; nom: string }): EtatCommune {
  let reference = prixReference(code, s.type, { dvf: s.dvf, notaires: s.notaires });
  // DVF : la carte ne colore que les communes qui ont leur propre médiane (au moins 5 ventes),
  // sinon toutes les petites communes prendraient la couleur du département.
  if (reference && !reference.hypothese && reference.niveau !== "commune") reference = null;
  const surface = reference && s.budget > 0 ? s.budget / reference.prixM2 : null;
  const loyer = s.loyers?.communes[code]?.[s.type] ?? null;
  return {
    code,
    nom,
    reference,
    surface,
    classe: classeSurface(surface),
    estimee: reference !== null && reference.niveau !== "commune",
    loyer,
    rendementBrut: reference && loyer ? (loyer.m2 * 12) / reference.prixM2 : null,
  };
}

export function etatsCommunes(communes: { c: string; n: string }[], s: Sources): EtatCommune[] {
  return communes.map(({ c, n }) => etatCommune({ code: c, nom: n, ...s }));
}

/**
 * Les communes où le budget achète le plus de surface. Écartées du classement (mais pas de la carte) :
 * les médianes DVF sur trop peu de ventes, et les repères estimés au niveau d'un secteur ou d'un
 * département, qui donneraient la même surface à des dizaines de communes.
 */
export function meilleuresCommunes(etats: EtatCommune[], n: number, ventesMin = baremes.carte.ventesMinClassement): EtatCommune[] {
  return etats
    .filter((e): e is EtatCommune & { surface: number } => e.surface !== null)
    .filter((e) => !e.estimee && (e.reference!.hypothese || e.reference!.ventes! >= ventesMin))
    .sort((a, b) => b.surface - a.surface)
    .slice(0, n);
}
