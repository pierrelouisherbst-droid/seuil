# Démarrer le site avec Claude Code

## Avant de commencer (une seule fois)

1. **Node.js** : installe la version LTS depuis nodejs.org.
2. **GitHub** : crée un compte gratuit sur github.com.
3. **Vercel** : crée un compte gratuit sur vercel.com (offre Hobby), en te connectant avec GitHub.

C'est tout : pas de clé API, pas de nom de domaine, rien de payant. Le site sera en ligne à une adresse gratuite du type `ton-projet.vercel.app`.

## Préparer le dossier

1. Dézippe le kit : tu obtiens un dossier `seuil-kit`. C'est ton dossier de projet ; renomme-le `seuil` si tu préfères.
2. Vérifie que tu vois `CLAUDE.md`, `DEMARRAGE.md`, `cas-de-test.md`, `data/` et `maquettes/` directement dedans.
3. Ouvre l'application Claude, onglet **Code**, et choisis le dossier `seuil`.
4. Tape `/plugin`, regarde l'onglet **Discover** et installe un plugin de design frontend s'il y en a un. C'est facultatif : le CLAUDE.md fait déjà l'essentiel.

Maquettes en ligne, à garder ouvertes à côté : https://claude.ai/artifact/CosTufUrLK5mbbuUMCivgj

## Les étapes, une par session

Copie le message de l'étape, attends que ce soit fini, teste, puis passe à la suivante. Si quelque chose ne te va pas, dis-le simplement : « le bouton est trop petit », « le chiffre ne bouge pas quand je change la durée »...

**Étape 1 : le moteur de calcul**
> Lis CLAUDE.md et cas-de-test.md. Crée le projet Next.js avec la stack prévue, initialise git, puis code le moteur de calcul dans lib/calcul en commençant par les tests de cas-de-test.md. Lance les tests et montre-moi le résultat. Pas d'interface pour l'instant.

**Étape 2 : l'accueil et le simulateur**
> Construis la page d'accueil et le simulateur d'après les maquettes Main.dc.html et Simulateur.dc.html, branchés sur le moteur. Vérifie le rendu à 390 px et à 1440 px, puis lance le site en local pour que je le teste.

**Étape 3 : le résultat, les projections et les stress tests**
> Construis les écrans résultat et projections d'après Resultat.dc.html et Projections.dc.html : onglets résidence / locatif, achat à deux, scénarios, stress tests, comparatif placement. Avant de coder la fiscalité des trois régimes, propose-moi comment tu comptes la calculer.

**Étape 4 : l'apport et le score banque**
> Construis l'écran apport d'après Apport.dc.html : plan d'épargne, score banque avec un barème de points transparent que tu me proposes d'abord, et parcours d'achat.

**Étape 5 : l'analyse d'annonce**
> Construis d'abord la fonction prixReference décrite dans CLAUDE.md (DVF hors Alsace-Moselle, data/prix-alsace-moselle.json pour le 67, le 68 et le 57, avec l'ordre de repli), avec ses tests. Puis construis l'analyse d'annonce d'après Annonce.dc.html, entièrement dans le navigateur, sans IA ni serveur : écris d'abord une vingtaine d'annonces de test aux formats variés, puis l'extraction par règles dans lib/annonce, puis l'écran où chaque champ trouvé est modifiable et chaque champ manquant est demandé. Teste avec une annonce à Lyon et une à Colmar, et montre-moi la différence d'affichage.

**Étape 6 : la carte**
> Écris le script d'agrégation dans scripts/ : médianes DVF par commune hors 57, 67 et 68, loyers de la carte des loyers 2025 partout, et pour l'Alsace-Moselle les zones de data/prix-alsace-moselle.json appliquées à chaque commune selon l'ordre de repli. Puis construis la carte avec la trame hachurée pour les communes estimées.

**Étape 7 : le PDF, le partage et la mise en ligne**
> Ajoute le dossier PDF pour la banque, le lien de partage (état dans l'URL) et le visuel story. Puis prépare la mise en ligne gratuite sur Vercel (offre Hobby, export statique, adresse .vercel.app) et guide-moi pas à pas.

## Avant de lancer publiquement

- Vérifier toutes les valeurs marquées `"a_verifier": true` dans `data/baremes.json` sur des sources officielles.
- Compléter les plafonds du PTZ et les paramètres du statut du bailleur privé.
- Alsace-Moselle : compléter les valeurs `null` de `data/prix-alsace-moselle.json` (Haut-Rhin, Colmar, Moselle, Metz) avec la dernière publication des notaires, actualiser Mulhouse. Ces chiffres sont affichés comme hypothèse ; si le site devient payant ou prend de l'ampleur, demander une autorisation ou un partenariat aux chambres des notaires.
- Mentions légales, page « comment on calcule » avec les sources.
- Si tu veux un jour gagner de l'argent en envoyant des clients à des courtiers, vérifier le statut nécessaire (ORIAS, indicateur d'affaires) avant d'ajouter le moindre lien rémunéré.
