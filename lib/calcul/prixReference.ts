/**
 * Prix de référence au m² d'une commune : une seule fonction pour l'interface, qui ne sait pas
 * d'où vient le chiffre (CLAUDE.md).
 * - Partout sauf 57, 67, 68 : médianes DVF pré-agrégées (scripts/agreger-dvf.mjs), commune puis département.
 * - 57, 67, 68 : publications des notaires (data/prix-alsace-moselle.json), repli commune → secteur → département.
 */
import alsaceJson from "@/data/prix-alsace-moselle.json";
import { baremes } from "./baremes";

export type TypeLogement = "appartement" | "maison";

export interface ReferencePrix {
  prixM2: number;
  niveau: "commune" | "secteur" | "departement";
  source: string;
  periode: string;
  precision: "fine" | "moyenne";
  /** Nom de la zone comparée (« Lyon 3e Arrondissement », « Haut-Rhin »). */
  zone: string;
  /** Vrai pour les repères des notaires (57, 67, 68) : à présenter comme une hypothèse. */
  hypothese: boolean;
  /** DVF : nombre de ventes de la médiane. */
  ventes?: number;
  url?: string;
}

/** Fichier public/data/communes/prix/<dep>.json produit par le script d'agrégation. */
export interface FichierDvf {
  departement: string;
  source: string;
  url: string;
  periode: { debut: string; fin: string };
  departement_entier: Record<TypeLogement, { prixM2: number; ventes: number } | null>;
  communes: Record<string, { nom: string; cp: string[] } & Record<TypeLogement, { prixM2: number; ventes: number } | null>>;
}

interface ZoneAlsace {
  code: string;
  nom: string;
  niveau: string;
  parent?: string;
  membres?: string[];
  cp?: string[];
  appartement_ancien_m2: number | null;
  periode?: string;
  source?: string;
  url?: string;
}
export interface DonneesAlsace {
  zones: ZoneAlsace[];
}
const ALSACE = alsaceJson as unknown as DonneesAlsace;
export const DEPARTEMENTS_NOTAIRES = ["57", "67", "68"];

const NOMS_DEPARTEMENTS: Record<string, string> = { "57": "Moselle", "67": "Bas-Rhin", "68": "Haut-Rhin" };

/** Département d'un code INSEE ou d'un code postal (Corse et outre-mer compris). */
export function departementDe(code: string): string {
  if (code.startsWith("97")) return code.slice(0, 3);
  if (/^2[AB]/i.test(code)) return code.slice(0, 2).toUpperCase();
  if (code.startsWith("20")) return Number(code.slice(0, 3)) < 202 ? "2A" : "2B";
  return code.slice(0, 2);
}

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const moisAnnee = (iso: string) => `${MOIS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

function depuisDvf(code: string, type: TypeLogement, dvf: FichierDvf): ReferencePrix | null {
  const base = {
    source: dvf.source,
    url: dvf.url,
    periode: `ventes de ${moisAnnee(dvf.periode.debut)} à ${moisAnnee(dvf.periode.fin)}`,
    hypothese: false,
  };
  const c = dvf.communes[code]?.[type];
  if (c) return { ...base, prixM2: c.prixM2, ventes: c.ventes, niveau: "commune", precision: "fine", zone: dvf.communes[code].nom };
  const d = dvf.departement_entier[type];
  if (d) return { ...base, prixM2: d.prixM2, ventes: d.ventes, niveau: "departement", precision: "moyenne", zone: `département ${dvf.departement}` };
  return null;
}

function depuisNotaires(code: string, type: TypeLogement, donnees: DonneesAlsace): ReferencePrix | null {
  // Les publications ne donnent un prix au m² que pour les appartements anciens.
  if (type !== "appartement") return null;
  const zones = donnees.zones;
  const parCode = (c: string | undefined) => zones.find((z) => z.code === c);
  let zone = parCode(code) ?? zones.find((z) => z.membres?.includes(code)) ?? parCode(departementDe(code));
  while (zone && zone.appartement_ancien_m2 === null) zone = parCode(zone.parent);
  if (!zone || zone.appartement_ancien_m2 === null) return null;
  const niveau = zone.niveau === "commune" ? "commune" : zone.niveau === "departement" ? "departement" : "secteur";
  return {
    prixM2: zone.appartement_ancien_m2,
    niveau,
    precision: niveau === "commune" ? "fine" : "moyenne",
    zone: zone.nom,
    source: zone.source ?? "Notaires de France – Notaires Alsace Moselle",
    periode: zone.periode ?? "",
    url: zone.url,
    hypothese: true,
  };
}

/**
 * Prix de référence au m² pour une commune (code INSEE) ou, si la commune est inconnue, pour
 * son département (code à 2 ou 3 caractères). null : pas de repère publiable, l'écran le demande.
 */
export function prixReference(
  codeInsee: string,
  typeBien: TypeLogement,
  sources: { dvf?: FichierDvf | null; notaires?: DonneesAlsace } = {},
): ReferencePrix | null {
  const dep = departementDe(codeInsee);
  if (DEPARTEMENTS_NOTAIRES.includes(dep)) return depuisNotaires(codeInsee, typeBien, sources.notaires ?? ALSACE);
  return sources.dvf && sources.dvf.departement === dep ? depuisDvf(codeInsee, typeBien, sources.dvf) : null;
}

// ---------- retrouver la commune d'une annonce ----------

const normaliser = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\bst(e?)\b/g, "saint$1")
    .replace(/[-'’]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export interface CommuneTrouvee {
  /** Code INSEE, ou code du département quand on ne connaît que lui. */
  code: string;
  nom: string;
  departement: string;
}

/**
 * Code postal d'abord (il distingue les arrondissements), puis nom. Le nom seul ne suffit pas
 * hors des données chargées : on renvoie alors null et l'écran demande la commune.
 */
export function trouverCommune(
  { codePostal, ville }: { codePostal?: string | null; ville?: string | null },
  sources: { dvf?: FichierDvf | null; notaires?: DonneesAlsace } = {},
): CommuneTrouvee | null {
  const notaires = sources.notaires ?? ALSACE;
  const communesNotaires = notaires.zones.filter((z) => z.niveau === "commune");
  const nomVoulu = ville ? normaliser(ville) : null;

  if (codePostal) {
    const dep = departementDe(codePostal);
    if (DEPARTEMENTS_NOTAIRES.includes(dep)) {
      const z = communesNotaires.find((x) => x.cp?.includes(codePostal));
      if (z) return { code: z.code, nom: z.nom, departement: dep };
      return { code: dep, nom: ville ?? NOMS_DEPARTEMENTS[dep], departement: dep };
    }
    if (sources.dvf?.departement === dep) {
      const candidats = Object.entries(sources.dvf.communes).filter(([, c]) => c.cp.includes(codePostal));
      // le plus précis : un arrondissement plutôt que la ville entière, la commune nommée si plusieurs
      const tri = candidats.sort(([, a], [, b]) => a.cp.length - b.cp.length);
      const choisi = (nomVoulu && tri.find(([, c]) => normaliser(c.nom).startsWith(nomVoulu))) || tri[0];
      if (choisi) return { code: choisi[0], nom: choisi[1].nom, departement: dep };
    }
    return { code: dep, nom: ville ?? `département ${dep}`, departement: dep };
  }

  if (nomVoulu) {
    const z = communesNotaires.find((x) => normaliser(x.nom) === nomVoulu);
    if (z) return { code: z.code, nom: z.nom, departement: departementDe(z.code) };
    const c = sources.dvf && Object.entries(sources.dvf.communes).find(([, x]) => normaliser(x.nom) === nomVoulu);
    if (c) return { code: c[0], nom: c[1].nom, departement: departementDe(c[0]) };
  }
  return null;
}

// ---------- verdict sur le prix d'une annonce ----------

export type VerdictPrix = "bonne-affaire" | "au-prix" | "trop-cher";

export interface ResultatVerdict {
  prixM2: number;
  /** (prix au m² − repère) / repère : > 0 = plus cher que la médiane. */
  ecart: number;
  tolerance: number;
  verdict: VerdictPrix;
  /** Ce que le prix dépasse la médiane, en euros (0 si en dessous) : une piste de négociation. */
  marge: number;
}

/** Compare le prix au m² d'une annonce au repère ; la zone « au prix » s'élargit si le repère est moins précis. */
export function verdictPrix(
  e: { prix: number; surface: number; repereM2: number; precision: "fine" | "moyenne" },
  t: { toleranceFine: number; toleranceMoyenne: number } = baremes.analyseAnnonce,
): ResultatVerdict {
  if (!(e.surface > 0) || !(e.repereM2 > 0)) throw new RangeError("Surface et repère doivent être positifs.");
  const prixM2 = e.prix / e.surface;
  const ecart = prixM2 / e.repereM2 - 1;
  const tolerance = e.precision === "fine" ? t.toleranceFine : t.toleranceMoyenne;
  const verdict = ecart > tolerance ? "trop-cher" : ecart < -tolerance ? "bonne-affaire" : "au-prix";
  return { prixM2, ecart, tolerance, verdict, marge: Math.max(0, e.prix - e.repereM2 * e.surface) };
}

/** Année à partir de laquelle un logement de cette classe ne pourra plus être loué (null : pas concerné). */
export function interdictionLocation(dpe: string | null, calendrier: Record<string, string> = baremes.dpeInterdictionLocation): string | null {
  return dpe ? (calendrier[dpe.toUpperCase()] ?? null) : null;
}
