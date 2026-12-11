# Seuil — simulateur immobilier pour les jeunes

Ce fichier est lu au début de chaque session. Il fait foi pour le style, les règles de calcul et les contraintes du projet. En cas de doute, on suit ce fichier ; s'il ne dit rien, on demande à Pierre-Louis avant de trancher.

## Le produit en une phrase

Un site qui dit à un jeune de 20 à 35 ans ce qu'il peut acheter aujourd'hui, ce que ça lui coûte et ce que ça lui rapporte sur 1, 5 et 10 ans, en résidence principale ou en locatif. Une recherche à l'instant T : pas de compte, pas d'email, pas de notification, rien n'est stocké.

## Contraintes non négociables

- **Aucun compte utilisateur, aucune base de données de données personnelles.** Tous les calculs tournent dans le navigateur.
- **Partage = un lien.** L'état de la simulation est encodé dans l'URL (paramètres ou hash). Rien côté serveur.
- **Aucun serveur, aucune API payante.** Le site est entièrement statique. L'analyse d'annonce se fait elle aussi dans le navigateur : le texte collé ne quitte jamais l'appareil.
- **Coût zéro.** Pas de publicité, pas de partenariat, pas de service payant : hébergement sur l'offre gratuite Hobby de Vercel (usage personnel et non commercial) avec l'adresse gratuite en `.vercel.app`. Avant d'ajouter une dépendance ou un service, vérifier qu'il est gratuit et le signaler.
- **Pas de cookies de suivi.** Si on ajoute de la mesure d'audience plus tard, ce sera une solution sans cookie et respectueuse du RGPD, et on en parle d'abord.
- **Aucun chiffre réglementaire en dur dans les composants.** Tout vient de `data/baremes.json`, où chaque valeur porte sa source et sa date.
- **Mention visible partout où il y a un résultat** : « Simulation indicative, ce n'est pas un conseil en investissement. »

## Stack

- Next.js (App Router) + TypeScript strict
- Tailwind CSS, avec les tokens ci-dessous déclarés dans la config (pas de couleur en dur hors tokens)
- Framer Motion pour les animations
- Vitest pour les tests du moteur de calcul
- Graphiques : SVG fait main ou Recharts, sobres, dans le style des maquettes
- PDF généré côté navigateur (`@react-pdf/renderer` ou équivalent)
- Carte : contours des communes en GeoJSON simplifié (données administratives ouvertes, Etalab / IGN) dessinés en SVG ou avec MapLibre GL, sans fond de carte payant ; valeurs pré-agrégées en JSON statique, aucun appel à une API pendant la navigation
- Analyse d'annonce : extraction dans le navigateur par règles (expressions régulières et mots-clés) dans `lib/annonce/`. Champs visés : prix, surface, nombre de pièces, DPE, charges de copropriété, taxe foncière, étage, ville ou code postal, neuf ou ancien. Chaque champ trouvé est affiché et modifiable ; un champ introuvable est demandé à l'utilisateur au lieu d'être deviné. Tests sur une vingtaine d'annonces types écrites à la main (formats variés : « 152 000 € », « 152k€ », « Prix : 152.000 euros », « DPE : E », « classe énergie E »…).
- Hébergement : Vercel, offre Hobby gratuite, export statique (`output: 'export'`)

## Arborescence visée

```
app/                    pages : accueil, apport, simulateur, resultat, projections, annonce
components/             UI réutilisable (Slider, Chips, Toggle, Card, Gauge, Chart…)
lib/calcul/             fonctions pures, sans React, 100 % testées
lib/annonce/            extraction des infos d'une annonce, sans IA ni serveur
lib/partage/            encodage / décodage de l'état dans l'URL
data/baremes.json       taux, plafonds, fiscalité, avec source et date
data/communes/          JSON statiques pour la carte (prix et loyers agrégés)
tests/                  tests Vitest, dont tous les cas de cas-de-test.md
```

## Design

Référence visuelle : le dossier `maquettes/` et le canvas en ligne (lien dans DEMARRAGE.md). On reproduit fidèlement l'esprit, on améliore le détail.

**Couleurs**
| Token | Valeur | Usage |
|---|---|---|
| `bg` | `#0B0E13` | fond de page |
| `surface` | `#141922` | cartes |
| `surface-2` | `#1B222D` | éléments au-dessus d'une carte |
| `border` | `#263040` | bordures |
| `text` | `#F3F2ED` | texte principal |
| `muted` | `#A3ACB9` | texte secondaire (contraste ≥ 4,5:1 sur bg et surface) |
| `accent` | `#C8F031` | l'unique couleur d'accent, boutons principaux, chiffres clés |
| `on-accent` | `#0B0E13` | texte sur l'accent |
| `data-blue` | `#7CB8FF` | apport, scénario optimiste, placement |
| `data-orange` | `#FF9466` | frais, scénario pessimiste, alertes |

Pas de dégradés décoratifs, pas d'emoji, pas de cartes avec bordure gauche colorée.

**Typo** : Space Grotesk (titres et gros chiffres, 600–700, letter-spacing négatif) + Inter (texte, 400–600). Chiffres en `tabular-nums`. Corps de texte 15–16 px sur mobile.

**Formes** : rayons 14–24 px pour les cartes, boutons en pilule, cibles tactiles ≥ 44 px.

**Mouvement** (c'est une demande forte du projet, mais au service de la compréhension)
- Les chiffres clés défilent jusqu'à leur valeur (≈ 1,3 s, ease-out cubique).
- Les barres se remplissent, les courbes se dessinent, les sections apparaissent en douceur au scroll (≈ 0,6 s, `cubic-bezier(.2,.7,.2,1)`).
- Quand un curseur bouge, les résultats se mettent à jour en direct, avec une transition courte (≤ 0,3 s).
- Le scan de l'annonce : une ligne lumineuse qui balaie le texte pendant l'analyse.
- `prefers-reduced-motion` coupe toutes les animations. Rien ne doit dépendre d'une animation pour être compris.
- Viser 60 i/s sur un téléphone moyen : animer `transform` et `opacity`, pas la mise en page.

**Mobile d'abord** : chaque écran est conçu à 390 px de large puis adapté au desktop.

**Accessibilité** : vrais `<button>`, `<a>`, `<input>` avec `<label>`, navigation clavier, `aria-pressed` sur les choix, contraste vérifié.

## Ton des textes

Tutoiement, phrases courtes, zéro jargon sans explication. On dit « ce que tu peux emprunter », pas « capacité de financement ». Quand un résultat est mauvais, on le dit franchement et on dit quoi faire.

## Parcours

L'accueil pose une question : « Tu en es où ? »
1. **Je prépare mon apport** → plan d'épargne, score banque, parcours d'achat.
2. **J'ai un apport, je simule** → simulateur → résultat (onglets résidence / locatif, achat à deux, carte, PDF, partage) → projections, stress tests, comparatif placement.
3. **J'ai trouvé un bien** → analyse d'annonce → renvoie dans le résultat avec les chiffres pré-remplis.

Les dix fonctions : capacité d'emprunt, plan d'apport, score banque, résidence ou locatif, projections 1/5/10 ans, stress tests, immobilier ou placement, achat à deux, carte « où acheter », dossier PDF + partage (lien et visuel story).

## Règles de calcul

Toutes les fonctions vivent dans `lib/calcul/`, sont pures et testées. Les valeurs viennent de `baremes.json`.

**Capacité d'emprunt**
- Mensualité max = `revenus_nets_mensuels × taux_endettement_max − crédits_en_cours`, assurance comprise.
- Taux selon la durée et le profil (excellent / moyen / fragile).
- `r = taux_annuel / 12`, `n = durée × 12`
- `k = r / (1 − (1 + r)^−n) + taux_assurance_annuel / 12`
- `capital = mensualité_max / k`
- Durée max 25 ans, 27 ans seulement dans les cas prévus (neuf, construction, travaux ≥ 10 %), avec différé.

**Prix du bien possible**
- `prix = (capital + apport − garantie) / (1 + frais_notaire)`, avec `garantie = taux_garantie × capital`.
- Frais de notaire selon ancien ou neuf.

**Plan d'apport**
- Apport conseillé = `apport_conseille_pct × prix_visé`, qui couvre les frais de notaire et la garantie.
- Durée = `ceil((apport_conseillé − déjà_épargné) / épargne_mensuelle)` mois.

**Capital restant dû** après `m` mois : `C(1+r)^m − M_hors_assurance × ((1+r)^m − 1) / r`.

**Locatif**
- Rendement brut = `loyer × 12 / prix`.
- Rendement net de charges = `(loyer × (12 − mois_vacance) − charges_annuelles) / (prix × (1 + frais_notaire))`.
- Effort annuel = `mensualité × 12 + charges_annuelles − loyer × (12 − mois_vacance)`.
- Gain net à l'année `y` = `valeur(y) − capital_restant_dû(y) − apport − effort × y − travaux_cumulés`, avec `valeur(y) = prix × (1 + croissance)^y`.
- Trois scénarios (pessimiste, central, optimiste) définis dans `baremes.json`.
- Fiscalité : trois régimes comparés (location vide, meublé LMNP, bailleur privé). La version 1 de la maquette affiche « avant impôts » ; le vrai moteur doit calculer l'impôt sur le revenu (avec la tranche marginale saisie par l'utilisateur), les prélèvements sociaux propres à chaque régime et l'imposition de la plus-value à la revente. On en discute avant de coder cette partie.

**Stress tests** : vacance +3 mois/an, taxe foncière +30 %, 8 000 € de travaux en année 3, prix −10 %. Chacun recalcule tout. Indice de solidité : gain à 10 ans > 20 000 € « Solide », > 0 « Correct », sinon « Fragile » (seuils à affiner).

**Comparatif placement** : même apport et même effort mensuel placés à un rendement choisi par l'utilisateur, capitalisation mensuelle, comparé à la valeur nette du bien à 10 ans (valeur − capital restant dû − travaux).

**Score banque** : barème de points transparent (stabilité du contrat, comptes sans découvert, épargne régulière, crédits en cours, reste à vivre, apport). Chaque conseil affiche les points qu'il rapporte. C'est un outil pédagogique, pas une décision de banque : le dire à l'écran.

**Arrondis à l'affichage** : capacité à 500 €, prix à 1 000 €, mensualités à l'euro. Jamais d'arrondi dans les calculs intermédiaires.

## Données externes

**Prix de vente : deux régimes selon le département**
- **Partout sauf 57, 67, 68** : DVF (valeurs foncières, DGFiP, data.gouv.fr), prix médian au m² par commune et par type de bien, calculé sur les ventes des dernières années. Ne pas publier de médiane calculée sur moins de 5 ventes. Respecter les conditions de DVF : aucune donnée individuelle de vente affichée, pas d'indexation des ventes par les moteurs de recherche.
- **Bas-Rhin (67), Haut-Rhin (68), Moselle (57)** : DVF ne les couvre pas (livre foncier). On utilise `data/prix-alsace-moselle.json`, rempli à partir des publications des notaires (Notaires Alsace Moselle / Notaires de France), qui donnent des médianes par département et pour les principales villes et secteurs. Ce fichier contient les règles d'usage (mention de la source, autorisation à demander) et l'ordre de repli pour une commune sans chiffre publié : commune, puis secteur ou intercommunalité, puis département.
- Le moteur expose une seule fonction `prixReference(codeInsee, typeBien)` qui renvoie `{ prixM2, niveau: "commune" | "secteur" | "departement", source, periode, precision: "fine" | "moyenne" }`. L'interface ne sait pas d'où vient le chiffre, elle affiche ce que la fonction renvoie.

**Conséquences à l'écran pour 57, 67, 68**
- Analyse d'annonce : le verdict compare au repère renvoyé, avec la mention « Comparé au prix médian de [zone] » et le badge « Repère moins précis » quand le niveau n'est pas la commune. On élargit alors la zone « au prix » (par exemple ±10 % au lieu de ±5 %) pour ne pas sur-interpréter.
- Carte : les communes au niveau secteur ou département sont dessinées avec une trame hachurée et une légende « estimation au niveau du [secteur / département] ».
- Ces chiffres sont présentés comme une **hypothèse** : libellé « Repère indicatif (hypothèse) », source « Notaires de France – Notaires Alsace Moselle » et période d'étude toujours visibles, détail dans une info-bulle.
- Le prix de référence est un champ pré-rempli que l'utilisateur peut corriger ; tous les calculs suivent sa valeur.
- On ne reprend que les chiffres de synthèse publiés, jamais de tableau complet ni de fichier téléchargeable de ces données (voir `regles_d_usage` dans le JSON).

**Loyers : une seule source partout**
- **Carte des loyers** (ministère du Logement, ANIL), indicateurs de loyers d'annonce par commune, charges comprises, biens non meublés. Elle couvre toute la France hors Mayotte, Alsace-Moselle comprise. Rappeler que ce sont des loyers d'annonce, charges comprises : le rendement affiché est donc un peu optimiste ; le dire à l'écran.
- Les données sont pré-agrégées par un script dans `scripts/`, versionnées en JSON, avec la date d'extraction affichée.
- Citer les sources dans le pied de page et sur les écrans concernés.

## Façon de travailler

- Un module à la fois, dans l'ordre de DEMARRAGE.md. On ne commence pas le suivant tant que le précédent n'est pas validé par Pierre-Louis.
- Moteur de calcul : écrire les tests à partir de `cas-de-test.md` d'abord, puis le code, puis faire passer les tests.
- Après chaque écran : vérifier le rendu à 390 px et à 1440 px dans le navigateur, et avec les animations désactivées.
- Messages de commit courts, en français.
- Ne jamais committer `.env*` ni la clé API.
- Quand une règle de ce fichier semble fausse ou datée (taux, loi), le signaler au lieu de la changer en silence.
