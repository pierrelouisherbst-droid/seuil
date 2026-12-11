/**
 * État d'une simulation, encodé dans l'adresse (paramètres courts).
 * Rien n'est stocké ailleurs : le lien EST la sauvegarde.
 * Toute valeur reçue est contrôlée (bornes, listes) : un lien abîmé retombe sur les valeurs par défaut.
 */
import { baremes, seuilPalier, type NiveauLoyer, type Profil, type TypeBien } from "@/lib/calcul";

/** Tranches marginales proposées, en % entiers (0, 11, 30, 41, 45), lues dans baremes.json. */
export const TRANCHES_PCT = baremes.fiscalite.tranches.map((t) => Math.round(t * 100));

export interface EtatSimulation {
  objectif: "rp" | "loc";
  duo: boolean;
  revenus: number;
  revenus2: number;
  credits: number;
  apport: number;
  duree: 15 | 20 | 25;
  profil: Profil;
  bien: TypeBien;
  primo: boolean;
  /** Locatif : loyer mensuel hors charges et charges annuelles du propriétaire. */
  loyer: number;
  taxeFonciere: number;
  copropriete: number;
  assurancePno: number;
  /** Achat à deux : ta part du bien, en %. */
  part: number;
  /** Fiscalité : tranche marginale d'imposition, en %. */
  tmi: number;
  /** Régime affiché dans les projections ("avant" = avant impôts). */
  regime: "avant" | "vide" | "lmnp" | "bailleur";
  /** Bailleur privé : niveau de loyer choisi. */
  niveau: NiveauLoyer;
  /** Meublé : budget mobilier, payé à l'achat. */
  mobilier: number;
  /** Comparatif : enveloppe du placement. */
  enveloppe: "compte-titres" | "assurance-vie";
  /** Résidence principale : ton loyer actuel, pour acheter ou rester locataire. */
  loyerActuel: number;
  /** Plan d'apport : prix visé et épargne mensuelle (le déjà épargné est `apport`). */
  prixVise: number;
  epargneMensuelle: number;
  /** Score banque : niveaux choisis (identifiants de baremes.json → score_banque). */
  contrat: string;
  decouvert: string;
  typeCredit: string;
  /** Mois d'affilée avec de l'épargne (0, 1, 3 ou 6 : un par palier). */
  moisEpargne: number;
  /** Prix du bien d'une annonce analysée (0 : pas d'annonce, on simule le budget maximal). */
  prixAnnonce: number;
  /** Carte « où acheter » : département affiché ("" : pas encore choisi), commune choisie, type de bien. */
  departement: string;
  communeCarte: string;
  typeCarte: "appartement" | "maison";
}

/**
 * Valeurs de départ. Revenus, apport et bien locatif reprennent l'exemple de cas-de-test.md :
 * ce sont des points de départ modifiables, pas des chiffres de marché.
 */
export const ETAT_DEFAUT: EtatSimulation = {
  objectif: "rp",
  duo: false,
  revenus: 2400,
  revenus2: 2000,
  credits: 0,
  apport: 15_000,
  duree: 25,
  profil: "moyen",
  bien: "ancien",
  primo: true,
  loyer: 650,
  taxeFonciere: 900,
  copropriete: 600,
  assurancePno: 150,
  part: 50,
  tmi: 11,
  regime: "avant",
  niveau: "intermediaire",
  mobilier: baremes.fiscalite.amortissement.mobilierDefaut,
  enveloppe: "compte-titres",
  loyerActuel: baremes.loyerActuelDefaut,
  prixVise: 160_000,
  epargneMensuelle: 300,
  contrat: "cdi",
  decouvert: "jamais",
  typeCredit: "aucun",
  moisEpargne: 0,
  prixAnnonce: 0,
  departement: "",
  communeCarte: "",
  typeCarte: "appartement",
};

const criteres = baremes.scoreBanque.criteres;
const ids = (l: { id: string }[]) => l.map((n) => n.id);
/** Choix proposés pour l'épargne régulière : une valeur par palier du barème, plus « pas encore ». */
export const MOIS_EPARGNE = [0, ...criteres.epargne.paliers.map(seuilPalier).reverse()];

/** Bornes des curseurs (et des valeurs acceptées dans un lien). */
export const BORNES = {
  revenus: { min: 1200, max: 6000, pas: 50 },
  revenus2: { min: 0, max: 6000, pas: 50 },
  credits: { min: 0, max: 800, pas: 10 },
  apport: { min: 0, max: 80_000, pas: 1000 },
  loyer: { min: 200, max: 2500, pas: 10 },
  taxeFonciere: { min: 0, max: 4000, pas: 10 },
  copropriete: { min: 0, max: 6000, pas: 10 },
  assurancePno: { min: 0, max: 600, pas: 10 },
  part: { min: 10, max: 90, pas: 5 },
  mobilier: { min: 0, max: 20_000, pas: 500 },
  loyerActuel: { min: 200, max: 2500, pas: 10 },
  prixVise: { min: 80_000, max: 350_000, pas: 5000 },
  epargneMensuelle: { min: 50, max: 1200, pas: 25 },
  prixAnnonce: { min: 0, max: 3_000_000, pas: 100 },
} as const;

type CleNombre = keyof typeof BORNES;

const CLES: Record<keyof EtatSimulation, string> = {
  objectif: "o",
  duo: "d",
  revenus: "r",
  revenus2: "r2",
  credits: "c",
  apport: "a",
  duree: "n",
  profil: "p",
  bien: "b",
  primo: "pz",
  loyer: "l",
  taxeFonciere: "tf",
  copropriete: "cp",
  assurancePno: "pno",
  part: "pt",
  tmi: "t",
  regime: "f",
  niveau: "nv",
  mobilier: "m",
  enveloppe: "e",
  loyerActuel: "la",
  prixVise: "pv",
  epargneMensuelle: "em",
  contrat: "ct",
  decouvert: "dc",
  typeCredit: "tc",
  moisEpargne: "me",
  prixAnnonce: "pa",
  departement: "dp",
  communeCarte: "cm",
  typeCarte: "tl",
};

const parmi = <T extends string | number>(v: string | null, liste: readonly T[], defaut: T): T =>
  (liste.find((x) => String(x) === v) ?? defaut) as T;

/** Code (département, commune) gardé seulement s'il a la bonne forme ; sinon vide. */
const motif = (v: string | null, re: RegExp) => (v !== null && re.test(v) ? v : "");

function nombre(v: string | null, cle: CleNombre): number {
  const b = BORNES[cle];
  const n = Number(v);
  if (v === null || v === "" || !Number.isFinite(n)) return ETAT_DEFAUT[cle];
  return Math.min(b.max, Math.max(b.min, Math.round(n / b.pas) * b.pas));
}

export function decoderEtat(params: URLSearchParams | string): EtatSimulation {
  const q = typeof params === "string" ? new URLSearchParams(params) : params;
  const g = (k: keyof EtatSimulation) => q.get(CLES[k]);
  const bool = (k: "duo" | "primo") => (g(k) === null ? ETAT_DEFAUT[k] : g(k) === "1");
  return {
    objectif: parmi(g("objectif"), ["rp", "loc"] as const, ETAT_DEFAUT.objectif),
    duo: bool("duo"),
    revenus: nombre(g("revenus"), "revenus"),
    revenus2: nombre(g("revenus2"), "revenus2"),
    credits: nombre(g("credits"), "credits"),
    apport: nombre(g("apport"), "apport"),
    duree: parmi(g("duree"), [15, 20, 25] as const, ETAT_DEFAUT.duree),
    profil: parmi(g("profil"), ["excellent", "moyen", "fragile"] as const, ETAT_DEFAUT.profil),
    bien: parmi(g("bien"), ["ancien", "neuf"] as const, ETAT_DEFAUT.bien),
    primo: bool("primo"),
    loyer: nombre(g("loyer"), "loyer"),
    taxeFonciere: nombre(g("taxeFonciere"), "taxeFonciere"),
    copropriete: nombre(g("copropriete"), "copropriete"),
    assurancePno: nombre(g("assurancePno"), "assurancePno"),
    part: nombre(g("part"), "part"),
    tmi: parmi(g("tmi"), TRANCHES_PCT, ETAT_DEFAUT.tmi),
    regime: parmi(g("regime"), ["avant", "vide", "lmnp", "bailleur"] as const, ETAT_DEFAUT.regime),
    niveau: parmi(g("niveau"), ["intermediaire", "social", "tres_social"] as const, ETAT_DEFAUT.niveau),
    mobilier: nombre(g("mobilier"), "mobilier"),
    enveloppe: parmi(g("enveloppe"), ["compte-titres", "assurance-vie"] as const, ETAT_DEFAUT.enveloppe),
    loyerActuel: nombre(g("loyerActuel"), "loyerActuel"),
    prixVise: nombre(g("prixVise"), "prixVise"),
    epargneMensuelle: nombre(g("epargneMensuelle"), "epargneMensuelle"),
    contrat: parmi(g("contrat"), ids(criteres.contrat.niveaux), ETAT_DEFAUT.contrat),
    decouvert: parmi(g("decouvert"), ids(criteres.decouvert.niveaux), ETAT_DEFAUT.decouvert),
    typeCredit: parmi(g("typeCredit"), ids(criteres.credits.niveaux), ETAT_DEFAUT.typeCredit),
    moisEpargne: parmi(g("moisEpargne"), MOIS_EPARGNE, ETAT_DEFAUT.moisEpargne),
    prixAnnonce: nombre(g("prixAnnonce"), "prixAnnonce"),
    departement: motif(g("departement"), /^(\d{2}|2[AB]|97[1-4])$/),
    communeCarte: motif(g("communeCarte"), /^(\d{2}|2[AB])\d{3}$/),
    typeCarte: parmi(g("typeCarte"), ["appartement", "maison"] as const, ETAT_DEFAUT.typeCarte),
  };
}

/** Encode seulement ce qui diffère des valeurs par défaut : liens courts. */
export function encoderEtat(e: EtatSimulation): string {
  const q = new URLSearchParams();
  for (const k of Object.keys(CLES) as (keyof EtatSimulation)[]) {
    if (e[k] === ETAT_DEFAUT[k]) continue;
    const v = e[k];
    q.set(CLES[k], typeof v === "boolean" ? (v ? "1" : "0") : String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}
