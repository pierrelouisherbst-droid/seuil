/**
 * Score banque : barème de points transparent (outil pédagogique, pas une décision de banque).
 * Barème validé par Pierre-Louis à l'étape 4, lu dans baremes.json (score_banque).
 * Deux sortes de critères :
 * - à niveaux (contrat, découvert, crédits) : on choisit sa situation dans une liste ;
 * - à paliers (apport, épargne, reste à vivre) : une valeur chiffrée, comparée aux seuils.
 */
import { baremes } from "./baremes";

export interface Niveau {
  id: string;
  libelle: string;
  points: number;
  conseil?: { vers: string; texte: string };
}
/** « des » : au moins cette valeur ; « plus_de » : strictement plus. */
export type Palier = { des: number; points: number } | { plus_de: number; points: number };

export interface BaremeScore {
  criteres: {
    contrat: { libelle: string; niveaux: Niveau[] };
    apport: { libelle: string; paliers: Palier[] };
    decouvert: { libelle: string; niveaux: Niveau[] };
    epargne: { libelle: string; paliers: Palier[] };
    reste_a_vivre: { libelle: string; paliers: Palier[] };
    credits: { libelle: string; niveaux: Niveau[] };
  };
  verdicts: { des: number; libelle: string }[];
}

export type IdCritere = keyof BaremeScore["criteres"];

export interface EntreeScore {
  contrat: string;
  decouvert: string;
  credits: string;
  /** Déjà épargné et prix visé, pour la part d'apport. */
  dejaEpargne: number;
  prixVise: number;
  /** Mois d'affilée avec de l'épargne. */
  moisEpargne: number;
  /** Revenus nets du foyer, mensualités de crédits en cours, nombre d'adultes. */
  revenus: number;
  creditsMensuels: number;
  adultes: 1 | 2;
  tauxEndettementMax: number;
}

export interface LigneScore {
  id: IdCritere;
  libelle: string;
  points: number;
  max: number;
  /** Niveau choisi, ou valeur mesurée (part d'apport, mois, euros par adulte). */
  niveau?: string;
  valeur?: number;
}

export interface Conseil {
  critere: IdCritere;
  gain: number;
  /** Texte du barème (critères à niveaux) ; sinon la cible chiffrée à atteindre. */
  texte?: string;
  cible?: number;
}

export interface ResultatScore {
  total: number;
  verdict: string;
  lignes: LigneScore[];
  conseils: Conseil[];
}

const atteint = (v: number, p: Palier) => ("des" in p ? v >= p.des : v > p.plus_de);
/** Valeur seuil d'un palier, quelle que soit sa forme. */
export const seuilPalier = (p: Palier): number => ("des" in p ? p.des : p.plus_de);

/** Points d'une valeur selon des paliers (rangés du meilleur au moins bon) ; 0 sous le dernier. */
export function pointsPalier(valeur: number, paliers: Palier[]): number {
  return paliers.find((p) => atteint(valeur, p))?.points ?? 0;
}

/** Palier à viser : le meilleur, s'il n'est pas déjà atteint (comme les conseils à niveaux, qui visent le haut). */
function palierVise(valeur: number, paliers: Palier[]): Palier | undefined {
  const meilleur = paliers[0];
  return pointsPalier(valeur, paliers) < meilleur.points ? meilleur : undefined;
}

function niveau(liste: Niveau[], id: string): Niveau {
  const n = liste.find((x) => x.id === id);
  if (!n) throw new RangeError(`Niveau inconnu : ${id}`);
  return n;
}

/** Ce qu'il reste chaque mois, par adulte, une fois payés la mensualité maximale et les crédits en cours. */
export function resteAVivreParAdulte(e: Pick<EntreeScore, "revenus" | "creditsMensuels" | "adultes" | "tauxEndettementMax">): number {
  const mensualiteMax = Math.max(0, e.revenus * e.tauxEndettementMax - e.creditsMensuels);
  return (e.revenus - e.creditsMensuels - mensualiteMax) / e.adultes;
}

export function scoreBanque(e: EntreeScore, b: BaremeScore = baremes.scoreBanque): ResultatScore {
  const c = b.criteres;
  const lignes: LigneScore[] = [];
  const conseils: Conseil[] = [];
  const max = (l: Niveau[] | Palier[]) => Math.max(...l.map((x) => x.points));

  for (const id of ["contrat", "decouvert", "credits"] as const) {
    const liste = c[id].niveaux;
    const n = niveau(liste, e[id]);
    lignes.push({ id, libelle: c[id].libelle, points: n.points, max: max(liste), niveau: n.libelle });
    if (n.conseil) conseils.push({ critere: id, gain: niveau(liste, n.conseil.vers).points - n.points, texte: n.conseil.texte });
  }

  const mesures: [IdCritere & ("apport" | "epargne" | "reste_a_vivre"), number][] = [
    ["apport", e.prixVise > 0 ? e.dejaEpargne / e.prixVise : 0],
    ["epargne", e.moisEpargne],
    ["reste_a_vivre", resteAVivreParAdulte(e)],
  ];
  for (const [id, valeur] of mesures) {
    const paliers = c[id].paliers;
    const points = pointsPalier(valeur, paliers);
    lignes.push({ id, libelle: c[id].libelle, points, max: max(paliers), valeur });
    const p = palierVise(valeur, paliers);
    if (p) conseils.push({ critere: id, gain: p.points - points, cible: seuilPalier(p) });
  }

  const ordre: IdCritere[] = ["contrat", "apport", "decouvert", "epargne", "reste_a_vivre", "credits"];
  lignes.sort((x, y) => ordre.indexOf(x.id) - ordre.indexOf(y.id));
  conseils.sort((x, y) => y.gain - x.gain || ordre.indexOf(x.critere) - ordre.indexOf(y.critere));

  const total = lignes.reduce((s, l) => s + l.points, 0);
  const verdict = b.verdicts.find((v) => total >= v.des)!.libelle;
  return { total, verdict, lignes, conseils };
}
