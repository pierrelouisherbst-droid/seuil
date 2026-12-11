/**
 * Vingt annonces types écrites à la main, aux formats variés (CLAUDE.md, étape 5).
 * `attendu` : ce que l'extraction doit trouver ; un champ absent de l'annonce vaut null
 * (il sera demandé à l'utilisateur, jamais deviné).
 */
export interface Attendu {
  prix: number | null;
  surface: number | null;
  pieces: number | null;
  dpe: string | null;
  /** Charges de copropriété, par an. */
  chargesAnnuelles: number | null;
  taxeFonciere: number | null;
  etage: number | null;
  codePostal: string | null;
  ville: string | null;
  etat: "neuf" | "ancien" | null;
  type: "appartement" | "maison" | null;
}

export const ANNONCES: { nom: string; texte: string; attendu: Attendu }[] = [
  {
    nom: "Lyon 3e, format portail classique",
    texte: `Appartement T3 de 65 m² - Lyon 3e (69003)
Prix : 289 000 € (honoraires à la charge du vendeur)
Au 4ème étage avec ascenseur d'une copropriété de 1970, bel appartement traversant comprenant séjour de 24 m², deux chambres, cuisine indépendante. Cave.
Charges de copropriété : 1 680 €/an. Taxe foncière : 1 150 €.
DPE : D - GES : B.`,
    attendu: { prix: 289_000, surface: 65, pieces: 3, dpe: "D", chargesAnnuelles: 1680, taxeFonciere: 1150, etage: 4, codePostal: "69003", ville: "Lyon", etat: "ancien", type: "appartement" },
  },
  {
    nom: "Colmar, format agence avec FAI",
    texte: `COLMAR (68000) - Quartier Saint-Léon
À vendre appartement 2 pièces de 48,5 m² habitables au 2e étage.
Prix FAI : 152.000 euros dont 5 % d'honoraires TTC à la charge de l'acquéreur (prix hors honoraires 144 762 euros).
Classe énergie E. Charges : 95 €/mois. Taxe foncière 720 euros.
Bien en copropriété de 24 lots.`,
    attendu: { prix: 152_000, surface: 48.5, pieces: 2, dpe: "E", chargesAnnuelles: 1140, taxeFonciere: 720, etage: 2, codePostal: "68000", ville: "Colmar", etat: null, type: "appartement" },
  },
  {
    nom: "Prix en k€ et studio",
    texte: `Studio 22m2 Villeurbanne 69100, 3e étage sans ascenseur. 119k€. DPE F. Charges 600€/an, TF 480€. Idéal investisseur, loué 520 € par mois.`,
    attendu: { prix: 119_000, surface: 22, pieces: 1, dpe: "F", chargesAnnuelles: 600, taxeFonciere: 480, etage: 3, codePostal: "69100", ville: "Villeurbanne", etat: null, type: "appartement" },
  },
  {
    nom: "Maison avec terrain, pas d'étage",
    texte: `Maison de 110 m² sur un terrain de 650 m² à Bron (69500). 5 pièces dont 4 chambres, garage de 18 m².
Prix : 395 000 €. Taxe foncière : 1 600 € par an. Diagnostic de performance énergétique : classe C.`,
    attendu: { prix: 395_000, surface: 110, pieces: 5, dpe: "C", chargesAnnuelles: null, taxeFonciere: 1600, etage: null, codePostal: "69500", ville: "Bron", etat: null, type: "maison" },
  },
  {
    nom: "Neuf en VEFA, frais de notaire réduits",
    texte: `Programme neuf - Livraison 2027. Appartement T2 de 42 m² au 1er étage avec balcon de 8 m². 198 500 € TTC, frais de notaire réduits. RE2020, DPE A. Lyon 7e (69007).`,
    attendu: { prix: 198_500, surface: 42, pieces: 2, dpe: "A", chargesAnnuelles: null, taxeFonciere: null, etage: 1, codePostal: "69007", ville: "Lyon", etat: "neuf", type: "appartement" },
  },
  {
    nom: "Rez-de-chaussée, chiffres collés",
    texte: `F2 en rez-de-chaussée, 41m², 89000€, à rénover. Mulhouse 68100. Étiquette énergie : G. Charges annuelles 900 euros.`,
    attendu: { prix: 89_000, surface: 41, pieces: 2, dpe: "G", chargesAnnuelles: 900, taxeFonciere: null, etage: 0, codePostal: "68100", ville: "Mulhouse", etat: "ancien", type: "appartement" },
  },
  {
    nom: "Euro avant le nombre et pièces en lettres",
    texte: `Strasbourg Krutenau - trois pièces de 72 m2 (loi Carrez) au dernier étage (5e). Prix de vente : € 265 000. Provision pour charges : 140 € par mois. DPE : C.`,
    attendu: { prix: 265_000, surface: 72, pieces: 3, dpe: "C", chargesAnnuelles: 1680, taxeFonciere: null, etage: 5, codePostal: null, ville: "Strasbourg", etat: null, type: "appartement" },
  },
  {
    nom: "Annonce de particulier, minuscules",
    texte: `vends appart t4 85 m2 metz 57000, 3eme etage, 210000 euros a debattre. dpe e. taxe fonciere 1200 euros. charges copro 1500 euros par an.`,
    attendu: { prix: 210_000, surface: 85, pieces: 4, dpe: "E", chargesAnnuelles: 1500, taxeFonciere: 1200, etage: 3, codePostal: "57000", ville: "Metz", etat: null, type: "appartement" },
  },
  {
    nom: "Surface habitable étiquetée, autres surfaces avant",
    texte: `Belle maison familiale. Jardin de 400 m², terrasse de 30 m². Surface habitable : 135 m². 6 pièces. Prix 340 000 €. Consommation énergétique : D. Villeurbanne.`,
    attendu: { prix: 340_000, surface: 135, pieces: 6, dpe: "D", chargesAnnuelles: null, taxeFonciere: null, etage: null, codePostal: null, ville: "Villeurbanne", etat: null, type: "maison" },
  },
  {
    nom: "Prix avec espaces fines et loyer mentionné",
    texte: `Investissement locatif : T2 de 38 m² loué 610 €/mois charges comprises, Lyon 8e (69008), 2ème étage.\nPrix : 175 000 €\nDPE : E / GES : E\nTaxe foncière : 690 €\nCharges : 70 € / mois`,
    attendu: { prix: 175_000, surface: 38, pieces: 2, dpe: "E", chargesAnnuelles: 840, taxeFonciere: 690, etage: 2, codePostal: "69008", ville: "Lyon", etat: null, type: "appartement" },
  },
  {
    nom: "Aucun prix ni surface : tout doit être demandé",
    texte: `Charmant appartement lumineux en centre-ville, proche commerces et transports. Contactez-nous pour plus d'informations !`,
    attendu: { prix: null, surface: null, pieces: null, dpe: null, chargesAnnuelles: null, taxeFonciere: null, etage: null, codePostal: null, ville: null, etat: null, type: "appartement" },
  },
  {
    nom: "DPE en cours et prix en K€ avec espace",
    texte: `Appartement 3 pièces 60 m² - 1er étage - Bron. 205 K€. DPE en cours de réalisation. Copropriété : charges 110 €/mois.`,
    attendu: { prix: 205_000, surface: 60, pieces: 3, dpe: null, chargesAnnuelles: 1320, taxeFonciere: null, etage: 1, codePostal: null, ville: "Bron", etat: null, type: "appartement" },
  },
  {
    nom: "Prix décimal en millions",
    texte: `Lyon 6e (69006), appartement familial de 160 m², 6 pièces, 2e étage. Prix : 1,05 M€. Classe énergétique : C. Charges : 4 800 € par an.`,
    attendu: { prix: 1_050_000, surface: 160, pieces: 6, dpe: "C", chargesAnnuelles: 4800, taxeFonciere: null, etage: 2, codePostal: "69006", ville: "Lyon", etat: null, type: "appartement" },
  },
  {
    nom: "Duplex, étage 4/6",
    texte: `Duplex 4 pièces 95 m² étage 4/6, Lyon 69009. 349 900 € FAI. DPE B. Charges 2 100 €/an. Taxe foncière 1 400 €/an.`,
    attendu: { prix: 349_900, surface: 95, pieces: 4, dpe: "B", chargesAnnuelles: 2100, taxeFonciere: 1400, etage: 4, codePostal: "69009", ville: "Lyon", etat: null, type: "appartement" },
  },
  {
    nom: "Construit en 1930, ancien explicite",
    texte: `Immeuble ancien de 1930. Appartement T3 65,2 m² au 3e. 168 000 euros. Colmar. Étiquette énergétique F. Taxe foncière : 850 €. Copropriété de 8 lots, charges annuelles : 720 €.`,
    attendu: { prix: 168_000, surface: 65.2, pieces: 3, dpe: "F", chargesAnnuelles: 720, taxeFonciere: 850, etage: 3, codePostal: null, ville: "Colmar", etat: "ancien", type: "appartement" },
  },
  {
    nom: "Villa avec piscine, prix « au prix de »",
    texte: `Villa contemporaine 7 pièces, 180 m² habitables, terrain 1200 m². Proposée au prix de 590 000 euros. Classe énergie : B. Taxe foncière annuelle 2 300 €. 68000 Colmar.`,
    attendu: { prix: 590_000, surface: 180, pieces: 7, dpe: "B", chargesAnnuelles: null, taxeFonciere: 2300, etage: null, codePostal: "68000", ville: "Colmar", etat: null, type: "maison" },
  },
  {
    nom: "Pavillon, neuf jamais habité",
    texte: `Pavillon neuf jamais habité, 4 pièces, 92 m², Saint-Priest (69800). 329 000 €. DPE : A. Frais de notaire réduits.`,
    attendu: { prix: 329_000, surface: 92, pieces: 4, dpe: "A", chargesAnnuelles: null, taxeFonciere: null, etage: null, codePostal: "69800", ville: "Saint-Priest", etat: "neuf", type: "maison" },
  },
  {
    nom: "Prix avec point et sans symbole, F1 bis",
    texte: `Thionville centre, F1 bis de 30 m² au 1er étage. Prix: 79.500 EUR. DPE: D. Charges: 50 euros/mois.`,
    attendu: { prix: 79_500, surface: 30, pieces: 1, dpe: "D", chargesAnnuelles: 600, taxeFonciere: null, etage: 1, codePostal: null, ville: "Thionville", etat: null, type: "appartement" },
  },
  {
    nom: "Plusieurs montants : honoraires et travaux",
    texte: `Appartement T3 70 m², Villeurbanne (69100), 5ème étage. Prix 245 000 € honoraires inclus, soit 233 333 € hors honoraires. Travaux de ravalement votés : 6 000 €. Charges de copropriété 1 800 € par an. Taxe foncière 1 050 €. DPE D.`,
    attendu: { prix: 245_000, surface: 70, pieces: 3, dpe: "D", chargesAnnuelles: 1800, taxeFonciere: 1050, etage: 5, codePostal: "69100", ville: "Villeurbanne", etat: null, type: "appartement" },
  },
  {
    nom: "Format liste à puces avec « m² » loin du nombre",
    texte: `• Type : Appartement\n• Pièces : 2\n• Surface : 45 m²\n• Étage : RDC\n• Prix : 132 000 €\n• Ville : Metz (57050)\n• Classe énergie : E\n• Charges : 1 080 € / an\n• Taxe foncière : 640 €`,
    attendu: { prix: 132_000, surface: 45, pieces: 2, dpe: "E", chargesAnnuelles: 1080, taxeFonciere: 640, etage: 0, codePostal: "57050", ville: "Metz", etat: null, type: "appartement" },
  },
];
