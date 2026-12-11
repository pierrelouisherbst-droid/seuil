#!/usr/bin/env node
/**
 * Agrège les ventes DVF (DGFiP, data.gouv.fr, Licence Ouverte 2.0) en prix médians au m²
 * par commune et par type de bien. Ne publie aucune vente individuelle, et aucune médiane
 * calculée sur moins de 5 ventes (CLAUDE.md).
 *
 * Usage : node scripts/agreger-dvf.mjs <dossier des fichiers DVF> <département>...
 *   Le dossier contient les fichiers « <dep>-<année>.csv.gz » de
 *   https://files.data.gouv.fr/geo-dvf/latest/csv/<année>/departements/<dep>.csv.gz
 * Sortie : public/data/communes/prix/<dep>.json (lu par le navigateur, aucune API).
 *
 * Règles :
 * - ventes simples (« Vente », pas de VEFA, d'échange ni d'adjudication) ;
 * - une mutation = un seul logement (appartement ou maison), dépendances acceptées, aucun autre local ;
 * - prix au m² = valeur foncière / surface réelle bâtie, entre 9 m² et 1 000 m², gardé entre 200 et 25 000 €/m² ;
 * - Paris, Lyon et Marseille : chaque arrondissement, plus la ville entière.
 */
import { createReadStream, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { createGunzip } from "node:zlib";

const [dossier, ...departements] = process.argv.slice(2);
if (!dossier || departements.length === 0) {
  console.error("Usage : node scripts/agreger-dvf.mjs <dossier> <département>...");
  process.exit(1);
}
const MIN_VENTES = 5;
const TYPES = { Appartement: "appartement", Maison: "maison" };
const VILLES_ARRONDISSEMENTS = [
  { code: "75056", nom: "Paris", de: 75101, a: 75120 },
  { code: "69123", nom: "Lyon", de: 69381, a: 69389 },
  { code: "13055", nom: "Marseille", de: 13201, a: 13216 },
];

/** Découpe une ligne CSV (guillemets gérés). */
function champs(ligne) {
  const out = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < ligne.length; i++) {
    const c = ligne[i];
    if (q) {
      if (c === '"' && ligne[i + 1] === '"') (cur += '"'), i++;
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") out.push(cur), (cur = "");
    else cur += c;
  }
  out.push(cur);
  return out;
}

const mediane = (t) => {
  const s = [...t].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

async function lireFichier(chemin, mutations, dates) {
  const rl = createInterface({ input: createReadStream(chemin).pipe(createGunzip()), crlfDelay: Infinity });
  let entete = null;
  for await (const ligne of rl) {
    const v = champs(ligne);
    if (!entete) {
      entete = Object.fromEntries(v.map((n, i) => [n, i]));
      continue;
    }
    const g = (n) => v[entete[n]];
    if (g("nature_mutation") !== "Vente") continue;
    const id = g("id_mutation");
    let m = mutations.get(id);
    if (!m) {
      m = { valeur: Number(g("valeur_fonciere")), communes: new Set(), cp: new Map(), noms: new Map(), logements: new Map(), autre: false };
      mutations.set(id, m);
      const d = g("date_mutation");
      if (d < dates.min) dates.min = d;
      if (d > dates.max) dates.max = d;
    }
    const commune = g("code_commune");
    m.communes.add(commune);
    m.noms.set(commune, g("nom_commune"));
    if (g("code_postal")) m.cp.set(commune, g("code_postal").padStart(5, "0"));
    const type = g("type_local");
    if (TYPES[type]) {
      // une même maison apparaît sur plusieurs lignes (une par nature de culture) : on dédoublonne
      m.logements.set(`${type}|${g("surface_reelle_bati")}|${g("nombre_pieces_principales")}`, { type: TYPES[type], surface: Number(g("surface_reelle_bati")) });
    } else if (type && type !== "Dépendance") m.autre = true;
  }
}

async function agreger(dep) {
  const fichiers = readdirSync(dossier).filter((f) => f.startsWith(`${dep}-`) && f.endsWith(".csv.gz")).sort();
  if (fichiers.length === 0) throw new Error(`Aucun fichier DVF pour le ${dep} dans ${dossier}`);
  const mutations = new Map();
  const dates = { min: "9999", max: "0000" };
  for (const f of fichiers) await lireFichier(join(dossier, f), mutations, dates);

  const prix = new Map(); // code → { appartement: [], maison: [] }
  const infos = new Map(); // code → { nom, cp:Set }
  const ajouter = (code, nom, cp, type, p) => {
    if (!prix.has(code)) prix.set(code, { appartement: [], maison: [] });
    if (!infos.has(code)) infos.set(code, { nom, cp: new Set() });
    if (cp) infos.get(code).cp.add(cp);
    prix.get(code)[type].push(p);
  };
  const departement = { appartement: [], maison: [] };
  for (const m of mutations.values()) {
    if (m.autre || m.logements.size !== 1 || m.communes.size !== 1 || !(m.valeur > 0)) continue;
    const [{ type, surface }] = [...m.logements.values()];
    if (!(surface >= 9 && surface <= 1000)) continue;
    const p = m.valeur / surface;
    if (p < 200 || p > 25_000) continue;
    const [commune] = [...m.communes];
    ajouter(commune, m.noms.get(commune), m.cp.get(commune), type, p);
    departement[type].push(p);
    const n = Number(commune);
    for (const v of VILLES_ARRONDISSEMENTS) if (n >= v.de && n <= v.a) ajouter(v.code, v.nom, m.cp.get(commune), type, p);
  }

  const resume = (t) => (t.length >= MIN_VENTES ? { prixM2: Math.round(mediane(t)), ventes: t.length } : null);
  const communes = {};
  for (const [code, t] of [...prix.entries()].sort()) {
    const { nom, cp } = infos.get(code);
    communes[code] = { nom, cp: [...cp].sort(), appartement: resume(t.appartement), maison: resume(t.maison) };
  }
  const sortie = {
    departement: dep,
    source: "DVF (demandes de valeurs foncières), DGFiP, data.gouv.fr – Licence Ouverte 2.0",
    url: "https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees",
    periode: { debut: dates.min, fin: dates.max },
    regles: `Médiane des prix au m² des ventes d'un seul logement, ventes simples hors VEFA ; aucune médiane sous ${MIN_VENTES} ventes.`,
    extrait_le: new Date().toISOString().slice(0, 10),
    departement_entier: { appartement: resume(departement.appartement), maison: resume(departement.maison) },
    communes,
  };
  const dossierSortie = join("public", "data", "communes", "prix");
  mkdirSync(dossierSortie, { recursive: true });
  writeFileSync(join(dossierSortie, `${dep}.json`), JSON.stringify(sortie));
  console.log(`${dep} : ${Object.keys(communes).length} communes, ${dates.min} → ${dates.max}`);
}

for (const dep of departements) {
  if (["57", "67", "68"].includes(dep)) {
    console.warn(`${dep} : pas couvert par DVF (livre foncier), voir data/prix-alsace-moselle.json`);
    continue;
  }
  await agreger(dep);
}

// Index des noms de communes (pour une annonce sans code postal), refait à partir de tous les départements agrégés.
const dossierPrix = join("public", "data", "communes", "prix");
const normaliser = (s) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\bst(e?)\b/g, "saint$1").replace(/[-'’]/g, " ").replace(/\s+/g, " ").trim();
const index = { departements: [], noms: {} };
for (const f of readdirSync(dossierPrix).filter((x) => /^\w{2,3}\.json$/.test(x)).sort()) {
  const d = JSON.parse(readFileSync(join(dossierPrix, f), "utf8"));
  index.departements.push(d.departement);
  for (const [code, c] of Object.entries(d.communes)) (index.noms[normaliser(c.nom)] ??= []).push(code);
}
writeFileSync(join(dossierPrix, "index.json"), JSON.stringify(index));
console.log(`index : ${index.departements.length} département(s), ${Object.keys(index.noms).length} noms`);
