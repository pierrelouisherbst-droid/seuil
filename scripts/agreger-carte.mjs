#!/usr/bin/env node
/**
 * Prépare les fichiers statiques de la carte « où acheter », lus par le navigateur sans aucune API.
 *
 * Usage : node scripts/agreger-carte.mjs <contours communes .geojson.gz> <contours départements .geojson.gz> <dossier carte des loyers>
 *   - contours : Etalab, « Contours administratifs », communes-100m et departements-1000m
 *     https://etalab-datasets.geo.data.gouv.fr/contours-administratifs/latest/geojson/
 *     (données IGN Admin Express, Licence Ouverte 2.0)
 *   - carte des loyers 2025 (ministère du Logement, ANIL) : pred-app-mef-dhup.csv et pred-mai-mef-dhup.csv
 *     https://www.data.gouv.fr/datasets/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025
 *
 * Sorties :
 *   public/data/communes/contours/<dep>.json  tracés SVG déjà projetés (une commune = un chemin)
 *   public/data/communes/contours/index.json  liste des départements
 *   public/data/communes/loyers/<dep>.json    loyer d'annonce au m² par commune, appartement et maison
 *   data/prix-alsace-moselle.json             liste des communes de chaque intercommunalité publiée (champ « membres »),
 *                                             pour appliquer l'ordre de repli commune → secteur → département
 *
 * Les prix DVF sont faits à part par scripts/agreger-dvf.mjs (un fichier par département).
 * Pour le 57, le 67 et le 68, aucun chiffre des notaires n'est recopié dans ces fichiers : le navigateur
 * applique les zones de data/prix-alsace-moselle.json à chaque commune avec prixReference.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

const [fichierCommunes, fichierDepartements, dossierLoyers] = process.argv.slice(2);
if (!fichierCommunes || !fichierDepartements || !dossierLoyers) {
  console.error("Usage : node scripts/agreger-carte.mjs <communes.geojson.gz> <departements.geojson.gz> <dossier loyers>");
  process.exit(1);
}

const LARGEUR = 1000; // côté le plus long d'un département, en unités du dessin
const VILLES_ARRONDISSEMENTS = new Set(["75056", "69123", "13055"]); // dessinées par arrondissement
const HORS_CHAMP = new Set(["975", "976", "977", "978", "984", "986", "987", "988", "989"]); // ni DVF ni carte des loyers
const extrait = new Date().toISOString().slice(0, 10);

const lireGeo = (f) => JSON.parse(gunzipSync(readFileSync(f)).toString("utf8")).features;

/* ---------- Contours ---------- */

const anneaux = (g) => (g.type === "Polygon" ? g.coordinates : g.coordinates.flat());

/** Tracé SVG compact : premier point absolu, puis déplacements relatifs ; points confondus après arrondi supprimés. */
function chemin(g, proj) {
  let d = "";
  for (const anneau of anneaux(g)) {
    const pts = [];
    for (const p of anneau) {
      const [x, y] = proj(p);
      const dernier = pts[pts.length - 1];
      if (!dernier || dernier[0] !== x || dernier[1] !== y) pts.push([x, y]);
    }
    if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
    if (pts.length < 3) continue;
    d += `M${pts[0][0]} ${pts[0][1]}l`;
    for (let i = 1; i < pts.length; i++) d += `${i > 1 && pts[i][0] - pts[i - 1][0] >= 0 ? " " : ""}${pts[i][0] - pts[i - 1][0]} ${pts[i][1] - pts[i - 1][1]}`;
    d += "z";
  }
  return d.replace(/ -/g, "-");
}

const communes = lireGeo(fichierCommunes);
const nomsDepartements = Object.fromEntries(lireGeo(fichierDepartements).map((f) => [f.properties.code, f.properties.nom]));

const parDepartement = new Map();
for (const f of communes) {
  const { code, departement } = f.properties;
  if (HORS_CHAMP.has(departement) || VILLES_ARRONDISSEMENTS.has(code) || !f.geometry) continue;
  if (!parDepartement.has(departement)) parDepartement.set(departement, []);
  parDepartement.get(departement).push(f);
}

const dossierContours = join("public", "data", "communes", "contours");
mkdirSync(dossierContours, { recursive: true });
const index = [];
for (const [dep, fs] of [...parDepartement.entries()].sort()) {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const f of fs)
    for (const a of anneaux(f.geometry))
      for (const [x, y] of a) (minX = Math.min(minX, x)), (maxX = Math.max(maxX, x)), (minY = Math.min(minY, y)), (maxY = Math.max(maxY, y));
  const kx = Math.cos((((minY + maxY) / 2) * Math.PI) / 180); // équirectangulaire corrigée : suffisant à l'échelle d'un département
  const echelle = LARGEUR / Math.max((maxX - minX) * kx, maxY - minY);
  const proj = ([x, y]) => [Math.round((x - minX) * kx * echelle), Math.round((maxY - y) * echelle)];
  const largeur = Math.round((maxX - minX) * kx * echelle);
  const hauteur = Math.round((maxY - minY) * echelle);
  const sortie = {
    departement: dep,
    nom: nomsDepartements[dep] ?? dep,
    source: "Contours administratifs Etalab (IGN Admin Express), Licence Ouverte 2.0",
    url: "https://www.data.gouv.fr/datasets/contours-administratifs",
    extrait_le: extrait,
    largeur,
    hauteur,
    communes: fs
      .map((f) => {
        let [a, b, c, e] = [Infinity, Infinity, -Infinity, -Infinity];
        for (const r of anneaux(f.geometry)) for (const p of r) {
          const [x, y] = proj(p);
          (a = Math.min(a, x)), (c = Math.max(c, x)), (b = Math.min(b, y)), (e = Math.max(e, y));
        }
        return { c: f.properties.code, n: f.properties.nom, d: chemin(f.geometry, proj), p: [Math.round((a + c) / 2), Math.round((b + e) / 2)] };
      })
      .filter((x) => x.d)
      .sort((x, y) => x.c.localeCompare(y.c)),
  };
  writeFileSync(join(dossierContours, `${dep}.json`), JSON.stringify(sortie));
  index.push({ code: dep, nom: sortie.nom });
}
writeFileSync(join(dossierContours, "index.json"), JSON.stringify({ departements: index }));
console.log(`contours : ${index.length} départements`);

/* ---------- Loyers ---------- */

/** CSV « ; » de la carte des loyers (encodage Windows-1252, décimales à virgule). */
function lireLoyers(fichier) {
  const texte = new TextDecoder("windows-1252").decode(readFileSync(fichier));
  const lignes = texte.split(/\r?\n/).filter(Boolean);
  const entete = lignes[0].split(";").map((s) => s.replace(/"/g, ""));
  return lignes.slice(1).map((l) => Object.fromEntries(l.split(";").map((v, i) => [entete[i], v.replace(/"/g, "")])));
}
const nombre = (s) => Number(String(s).replace(",", "."));
/** Fiabilité d'après le guide d'utilisation de l'ANIL : prudence sous 30 observations dans la commune ou sous un R² de 0,5. */
const indicateur = (r) => ({
  m2: Math.round(nombre(r["loypredm2"]) * 100) / 100,
  niveau: r["TYPPRED"] === "commune" ? "commune" : "maille",
  fiable: nombre(r["nbobs_com"]) >= 30 && nombre(r["R2_adj"]) >= 0.5,
});

const loyers = new Map(); // dep → { code: { appartement, maison } }
for (const [type, fichier] of [
  ["appartement", "pred-app-mef-dhup.csv"],
  ["maison", "pred-mai-mef-dhup.csv"],
]) {
  for (const r of lireLoyers(join(dossierLoyers, fichier))) {
    const dep = r["DEP"];
    if (!loyers.has(dep)) loyers.set(dep, {});
    const t = loyers.get(dep);
    (t[r["INSEE_C"]] ??= { appartement: null, maison: null })[type] = indicateur(r);
  }
}
const dossierLoyersSortie = join("public", "data", "communes", "loyers");
mkdirSync(dossierLoyersSortie, { recursive: true });
for (const [dep, t] of loyers) {
  writeFileSync(
    join(dossierLoyersSortie, `${dep}.json`),
    JSON.stringify({
      departement: dep,
      source: "Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin",
      jeu: "« Carte des loyers » 2025, ministère du Logement – Licence Ouverte 2.0",
      url: "https://www.data.gouv.fr/datasets/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025",
      periode: "3e trimestre 2025",
      precisions: "Loyers d'annonce, charges comprises, logements non meublés (appartement type de 52 m², maison type de 92 m²).",
      extrait_le: extrait,
      communes: Object.fromEntries(Object.entries(t).sort(([a], [b]) => a.localeCompare(b))),
    }),
  );
}
console.log(`loyers : ${loyers.size} départements`);

/* ---------- Alsace-Moselle : communes des intercommunalités publiées ---------- */

const cheminNotaires = join("data", "prix-alsace-moselle.json");
const notaires = JSON.parse(readFileSync(cheminNotaires, "utf8"));
for (const zone of notaires.zones) {
  if (!zone.epci) continue;
  zone.membres = communes
    .filter((f) => f.properties.epci === zone.epci)
    .map((f) => f.properties.code)
    .sort();
  zone.membres_source = `Contours administratifs Etalab, communes de l'EPCI ${zone.epci} (extrait le ${extrait})`;
  console.log(`${zone.nom} : ${zone.membres.length} communes`);
}
writeFileSync(cheminNotaires, JSON.stringify(notaires, null, 2) + "\n");
