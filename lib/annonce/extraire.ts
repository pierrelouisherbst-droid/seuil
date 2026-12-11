/**
 * Extraction des informations d'une annonce, par règles (expressions régulières et mots-clés).
 * Aucune IA, aucun serveur : le texte ne quitte pas le navigateur.
 * Un champ introuvable vaut null : l'écran le demande, on ne le devine pas.
 */

export interface Champ<T> {
  valeur: T;
  /** Le morceau de texte d'où vient la valeur, montré à l'utilisateur. */
  extrait: string;
  /** Vrai quand la règle a dû interpréter (ex. charges sans « par mois » ni « par an »). */
  aVerifier?: boolean;
}

export interface Annonce {
  prix: Champ<number> | null;
  surface: Champ<number> | null;
  pieces: Champ<number> | null;
  dpe: Champ<string> | null;
  /** Charges de copropriété ramenées à l'année. */
  chargesAnnuelles: Champ<number> | null;
  taxeFonciere: Champ<number> | null;
  /** 0 = rez-de-chaussée. */
  etage: Champ<number> | null;
  codePostal: Champ<string> | null;
  ville: Champ<string> | null;
  etat: Champ<"neuf" | "ancien"> | null;
  type: Champ<"appartement" | "maison"> | null;
}

// ---------- outils ----------

/** Montant : « 152 000 », « 152.000 », « 152000 », « 1,05 » (avec M), « 119 » (avec k). */
const NOMBRE = String.raw`\d{1,3}(?:[ .  ]\d{3})+(?:,\d+)?|\d+(?:,\d+)?`;
const DEVISE = String.raw`(?:€|euros?\b|eur\b)`;
const RE_MONTANT = new RegExp(
  String.raw`(?:(${NOMBRE})\s*([kKmM])?\s*${DEVISE})|(?:€\s*(${NOMBRE}))`,
  "gi",
);

function lireNombre(t: string): number {
  return Number(t.replace(/[ .  ]/g, "").replace(",", "."));
}

interface Montant {
  valeur: number;
  debut: number;
  fin: number;
  texte: string;
}

function montants(texte: string): Montant[] {
  const out: Montant[] = [];
  for (const m of texte.matchAll(RE_MONTANT)) {
    const brut = m[1] ?? m[3];
    let v = lireNombre(brut);
    const mult = m[2]?.toLowerCase();
    if (mult === "k") v *= 1000;
    if (mult === "m") v *= 1_000_000;
    out.push({ valeur: v, debut: m.index, fin: m.index + m[0].length, texte: m[0] });
  }
  return out;
}

const avant = (texte: string, i: number, n: number) => texte.slice(Math.max(0, i - n), i).toLowerCase();
const apres = (texte: string, i: number, n: number) => texte.slice(i, i + n).toLowerCase();
const PAR_MOIS = /^\s*(?:\/|par|un|chaque)?\s*mois\b|^\s*mensuel/;
const PAR_AN = /^\s*(?:\/|par|l')?\s*(?:an|année|annee)\b|^\s*annuel/;

/** L'extrait montré à l'écran : le passage trouvé, prolongé jusqu'à 20 caractères sur la même ligne. */
function extrait(texte: string, debut: number, fin: number): string {
  const d = debut;
  const finLigne = texte.indexOf("\n", fin);
  const f = Math.min(finLigne === -1 ? texte.length : finLigne, fin + 20);
  return texte.slice(d, f).trim();
}

const champ = <T,>(valeur: T, texte: string, debut: number, fin: number, aVerifier = false): Champ<T> => ({
  valeur,
  extrait: extrait(texte, debut, fin),
  ...(aVerifier ? { aVerifier } : {}),
});

// ---------- champs ----------

/** Prix : le plus gros montant d'au moins 10 000 €, hors charges, taxe, loyer, travaux et prix hors honoraires. */
export function extrairePrix(texte: string): Champ<number> | null {
  const exclus = /(charges?|taxe|fonci[èe]re|\btf\b|lou[ée]|loyer|travaux|hors honoraires|honoraires de|dont|soit)[^.\n]{0,25}$/;
  const candidats = montants(texte).filter(
    (m) => m.valeur >= 10_000 && !exclus.test(avant(texte, m.debut, 40)) && !PAR_MOIS.test(apres(texte, m.fin, 12)),
  );
  if (candidats.length === 0) return null;
  const m = candidats.reduce((a, b) => (b.valeur > a.valeur ? b : a));
  return champ(m.valeur, texte, m.debut, m.fin);
}

const RE_SURFACE = /(\d+(?:[.,]\d+)?)\s*(?:m²|m2|m 2|mètres? carrés?|metres? carres?)/gi;
const PIECE_ANNEXE = /(terrain|jardin|terrasse|balcon|cave|garage|parking|s[ée]jour|salon|chambre|cuisine|parcelle|grenier|cour|piscine|loggia|box)[^.\n,]{0,12}$/;

export function extraireSurface(texte: string): Champ<number> | null {
  const toutes = [...texte.matchAll(RE_SURFACE)].map((m) => ({
    valeur: lireNombre(m[1]),
    debut: m.index,
    fin: m.index + m[0].length,
    avant: avant(texte, m.index, 30),
    apres: apres(texte, m.index + m[0].length, 20),
  }));
  const etiquetee = toutes.find((m) => /(habitable|carrez|surface)[^.\n]{0,15}$/.test(m.avant) || /^\s*\(?\s*(habitables?|carrez|loi carrez)/.test(m.apres));
  const choisie = etiquetee ?? toutes.find((m) => !PIECE_ANNEXE.test(m.avant));
  return choisie ? champ(choisie.valeur, texte, choisie.debut, choisie.fin) : null;
}

const MOTS_NOMBRES: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10 };

export function extrairePieces(texte: string): Champ<number> | null {
  const regles: [RegExp, (m: RegExpMatchArray) => number][] = [
    [/\b(\d{1,2})\s*pi[èe]ces?\b/i, (m) => Number(m[1])],
    [/pi[èe]ces?\s*:\s*(\d{1,2})\b/i, (m) => Number(m[1])],
    [/\b[TF]\s?(\d{1,2})\b(?!\s*(?:€|m²|m2))/i, (m) => Number(m[1])],
    [/\b(un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)\s+pi[èe]ces?\b/i, (m) => MOTS_NOMBRES[m[1].toLowerCase()]],
    [/\bstudio\b/i, () => 1],
  ];
  for (const [re, lire] of regles) {
    const m = texte.match(re);
    if (m && m.index !== undefined) return champ(lire(m), texte, m.index, m.index + m[0].length);
  }
  return null;
}

const RE_DPE =
  /(?:\bdpe|classe\s+[ée]nerg(?:ie|[ée]tique)|[ée]tiquette\s+[ée]nerg(?:ie|[ée]tique)|performance\s+[ée]nerg[ée]tique|consommation\s+[ée]nerg[ée]tique)\s*(?::|=|-)?\s*(?:classe\s*)?([a-g])\b/i;

export function extraireDpe(texte: string): Champ<string> | null {
  const m = texte.match(RE_DPE);
  return m && m.index !== undefined ? champ(m[1].toUpperCase(), texte, m.index, m.index + m[0].length) : null;
}

/** Un montant juste après un libellé (« Charges : 95 €/mois »), avec sa période. */
function montantApres(texte: string, libelle: RegExp): { montant: Montant; periode: "mois" | "an" | null; debut: number } | null {
  for (const l of texte.matchAll(new RegExp(libelle.source, "gi"))) {
    const debut = l.index;
    const finLibelle = debut + l[0].length;
    const m = montants(texte).find((x) => x.debut >= finLibelle && x.debut - finLibelle <= 25);
    if (!m) continue;
    const entre = texte.slice(finLibelle, m.debut);
    if (/[\n.;]/.test(entre.replace(/\d[.]\d/g, ""))) continue;
    const suite = apres(texte, m.fin, 15);
    const contexte = (l[0] + entre).toLowerCase();
    const periode = PAR_MOIS.test(suite) || /mensuel/.test(contexte) ? "mois" : PAR_AN.test(suite) || /annuel/.test(contexte) ? "an" : null;
    return { montant: m, periode, debut };
  }
  return null;
}

export function extraireCharges(texte: string): Champ<number> | null {
  const r = montantApres(texte, /(?:provision\s+(?:pour|sur)\s+charges|charges(?:\s+de\s+copropri[ée]t[ée]|\s+copro)?(?:\s+(?:annuelles|mensuelles))?)\s*(?::|de)?/);
  if (!r) return null;
  const { montant: m, periode } = r;
  // Sans période écrite, on interprète et on le signale : petit montant = par mois.
  const parMois = periode === "mois" || (periode === null && m.valeur < 500);
  return champ(parMois ? m.valeur * 12 : m.valeur, texte, r.debut, m.fin, periode === null);
}

export function extraireTaxeFonciere(texte: string): Champ<number> | null {
  const r = montantApres(texte, /(?:taxe\s+fonci[èe]re|\btf\b)(?:\s+annuelle)?\s*(?::|de)?/);
  if (!r) return null;
  return champ(r.periode === "mois" ? r.montant.valeur * 12 : r.montant.valeur, texte, r.debut, r.montant.fin);
}

export function extraireEtage(texte: string): Champ<number> | null {
  const regles: [RegExp, (m: RegExpMatchArray) => number][] = [
    [/rez[- ]de[- ]chauss[ée]e|\brdc\b/i, () => 0],
    [/\b(\d{1,2})\s*(?:e|è|ème|eme|ième|er|re)\s+(?:et\s+dernier\s+)?[ée]tage/i, (m) => Number(m[1])],
    [/dernier\s+[ée]tage\s*\(\s*(\d{1,2})\s*(?:e|è|ème|eme|er)?\s*\)/i, (m) => Number(m[1])],
    [/[ée]tage\s*(?::|n°)?\s*(\d{1,2})\b/i, (m) => Number(m[1])],
    [/\bau\s+(\d{1,2})\s*(?:e|è|ème|eme|ième|er|re)\b(?!\s*arr)/i, (m) => Number(m[1])],
  ];
  for (const [re, lire] of regles) {
    const m = texte.match(re);
    if (m && m.index !== undefined) return champ(lire(m), texte, m.index, m.index + m[0].length);
  }
  return null;
}

const RE_CP = /\b((?:0[1-9]|[1-8]\d|9[0-5])\d{3}|97[1-6]\d{2})\b(?!\s*(?:€|euros?|eur\b|[kKmM]€|m²|m2))/g;

export function extraireCodePostal(texte: string): Champ<string> | null {
  for (const m of texte.matchAll(RE_CP)) {
    if (/(prix|€)\s*:?\s*$/i.test(avant(texte, m.index, 10))) continue;
    return champ(m[1], texte, m.index, m.index + m[0].length);
  }
  return null;
}

/** Mots en tête d'annonce qui ne sont jamais une ville. */
const PAS_UNE_VILLE = new Set(
  "appartement appart maison studio villa duplex triplex loft pavillon programme immeuble belle beau bel charmant charmante investissement vends vend vente type prix superbe magnifique rare exclusivité exclusivite proche centre quartier lumineux t1 t2 t3 t4 t5 f1 f2 f3 f4 f5 à a au le la les un une".split(" "),
);
const NOM = String.raw`[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’]*(?:[- ](?:sur|sous|lès|les|en|de|du|la|le|aux?|(?:[dl]['’])?[A-ZÀ-Ö][A-Za-zÀ-ÖØ-öø-ÿ'’]*))*`;

const enTitre = (v: string) =>
  v === v.toUpperCase() || v === v.toLowerCase()
    ? v.toLowerCase().replace(/(^|[- ])([a-zà-ÿ])/g, (_, s: string, c: string) => s + c.toUpperCase())
    : v;

export function extraireVille(texte: string): Champ<string> | null {
  const regles: RegExp[] = [
    new RegExp(String.raw`(?:ville|localisation|commune)\s*:\s*(${NOM})`, "i"),
    // « Lyon 3e (69003) », « Bron (69500) », « metz 57000 »
    new RegExp(String.raw`(${NOM})(?:\s+\d{1,2}\s*(?:e|er|ème|eme))?\s*\(?\s*(?:0[1-9]|[1-8]\d|9[0-5]|97)\d{3}\b(?!\s*(?:€|euros?))`),
    // « 68000 Colmar »
    new RegExp(String.raw`\b(?:0[1-9]|[1-8]\d|9[0-5])\d{3}\s+(${NOM})`),
    // « à Bron », « sur Villeurbanne »
    new RegExp(String.raw`\b(?:à|a|sur)\s+([A-ZÀ-Ö][A-Za-zÀ-ÖØ-öø-ÿ'’]+(?:-[A-ZÀ-Ö][A-Za-zÀ-ÖØ-öø-ÿ'’]+)*)\b`),
    // un mot seul entre deux points : « 168 000 euros. Colmar. »
    /(?:^|[.\-–]\s)\s*([A-ZÀ-Ö][a-zà-öø-ÿ'’]+(?:-[A-ZÀ-Ö][a-zà-öø-ÿ'’]+)*)\s*\.(?:\s|$)/m,
    // en tête d'annonce : « Thionville centre, … », « Strasbourg Krutenau - … »
    /^\s*([A-ZÀ-Ö][a-zà-öø-ÿ'’]+(?:-[A-ZÀ-Ö][a-zà-öø-ÿ'’]+)*)\b/,
  ];
  for (const re of regles) {
    const m = texte.match(re);
    if (!m || m.index === undefined) continue;
    // on garde le dernier mot plausible (« appart t4 85 m2 metz 57000 » → « metz »)
    const mots = m[1].trim().split(/\s+/);
    let nom = m[1].trim();
    if (mots.length > 1 && !/^(saint|sainte|st|ste)\b/i.test(nom)) {
      const garde: string[] = [];
      for (let i = mots.length - 1; i >= 0; i--) {
        const w = mots[i];
        const liaison = /^(sur|sous|lès|les|en|de|du|la|le|aux?)$/i.test(w);
        if ((!liaison && PAS_UNE_VILLE.has(w.toLowerCase())) || /\d/.test(w)) break;
        garde.unshift(w);
        if (/^[A-ZÀ-Ö]/.test(w) && garde.length > 0 && i > 0 && !/^(sur|sous|lès|les|en|de|du|la|le|aux?)$/i.test(mots[i - 1])) break;
      }
      nom = garde.join(" ");
    }
    if (!nom || PAS_UNE_VILLE.has(nom.toLowerCase())) continue;
    return champ(enTitre(nom), texte, m.index, m.index + m[0].length);
  }
  return null;
}

export function extraireEtat(texte: string): Champ<"neuf" | "ancien"> | null {
  const neuf = texte.match(/\b(?:programme\s+neuf|vefa|neuf|neuve|jamais\s+habit[ée]e?|livraison\s+20\d\d|frais\s+de\s+notaire\s+r[ée]duits|re\s?2020)\b/i);
  const neufVrai = neuf && neuf.index !== undefined && !/(?:à|a)\s+$/i.test(avant(texte, neuf.index, 3)) ? neuf : null;
  if (neufVrai && neufVrai.index !== undefined) return champ("neuf", texte, neufVrai.index, neufVrai.index + neufVrai[0].length);
  const ancien = texte.match(
    /\bancien(?:ne)?\b|[àa]\s+r[ée]nover|travaux\s+[àa]\s+pr[ée]voir|(?:construit|construction|immeuble|copropri[ée]t[ée]|r[ée]sidence|datant|b[aâ]ti)\D{0,15}(?:1[89]\d\d|20[01]\d)\b/i,
  );
  return ancien && ancien.index !== undefined ? champ("ancien", texte, ancien.index, ancien.index + ancien[0].length) : null;
}

export function extraireType(texte: string): Champ<"appartement" | "maison"> | null {
  const appart = texte.match(/\b(?:appartement|appart|studio|duplex|triplex|loft|[tf]\s?\d{1,2})\b/i);
  const maison = texte.match(/\b(?:maison|villa|pavillon|long[eè]re|chalet|mas)\b/i);
  const choisi =
    appart && maison ? (appart.index! <= maison.index! ? ["appartement", appart] : ["maison", maison]) : appart ? ["appartement", appart] : maison ? ["maison", maison] : null;
  if (!choisi) return null;
  const [type, m] = choisi as ["appartement" | "maison", RegExpMatchArray];
  return champ(type, texte, m.index!, m.index! + m[0].length);
}

export function extraireAnnonce(texte: string): Annonce {
  const etage = extraireEtage(texte);
  // Sans mot « appartement » ni « maison », un étage indique un appartement.
  const type = extraireType(texte) ?? (etage && etage.valeur > 0 ? { ...etage, valeur: "appartement" as const } : null);
  return {
    prix: extrairePrix(texte),
    surface: extraireSurface(texte),
    pieces: extrairePieces(texte),
    dpe: extraireDpe(texte),
    chargesAnnuelles: extraireCharges(texte),
    taxeFonciere: extraireTaxeFonciere(texte),
    etage: type?.valeur === "maison" ? null : etage,
    codePostal: extraireCodePostal(texte),
    ville: extraireVille(texte),
    etat: extraireEtat(texte),
    type,
  };
}
