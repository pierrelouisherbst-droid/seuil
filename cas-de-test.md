# Cas de test du moteur de calcul

Valeurs calculées en dehors du projet, sans arrondi intermédiaire. Les tests Vitest doivent les retrouver à 1 € près. Hypothèses communes : assurance 0,30 %/an du capital, garantie 1 % du capital, apport 15 000 €, taux d'endettement 35 %.

## Capacité d'emprunt et prix du bien

| Revenus nets/mois | Crédits en cours | Taux | Durée | Mensualité max | Capital empruntable | Mensualité hors assurance | Assurance/mois | Prix ancien (7,5 %) | Prix neuf (2,5 %) |
|---|---|---|---|---|---|---|---|---|---|
| 2 400 | 0 | 3,90 % | 25 ans | 840,00 | 153 472 | 801,63 | 38,37 | 155 291 | 162 866 |
| 2 400 | 0 | 3,80 % | 20 ans | 840,00 | 135 376 | 806,16 | 33,84 | 138 625 | 145 388 |
| 4 400 (à deux) | 150 | 3,70 % | 25 ans | 1 390,00 | 259 128 | 1 325,22 | 64,78 | 252 593 | 264 914 |
| 1 800 | 0 | 4,30 % | 25 ans | 630,00 | 110 615 | 602,35 | 27,65 | 115 822 | 121 472 |
| 3 000 | 200 | 3,55 % | 15 ans | 850,00 | 114 503 | 821,37 | 28,63 | 119 403 | 125 227 |

Affichage attendu pour la première ligne : capacité « 153 500 € », prix ancien « 155 000 € ».

## Capital restant dû

Cas de la première ligne (153 472 € à 3,90 % sur 25 ans) :

| Après | Capital restant dû |
|---|---|
| 1 an | 149 772 |
| 5 ans | 133 444 |
| 10 ans | 109 112 |

## Projection locative

Bien à 155 000 €, financé comme la première ligne, loué 650 €/mois. Charges annuelles 1 650 € (taxe foncière 900, copropriété 600, assurance propriétaire non occupant 150). Avant impôts, sans stress test.

| Scénario | Effort annuel | Gain net à l'achat | 1 an | 5 ans | 10 ans |
|---|---|---|---|---|---|
| Pessimiste (prix stables, 2 mois de vacance) | 5 230 | −13 472 | −15 002 | −19 594 | −21 412 |
| Central (prix +1,5 %/an, 1 mois de vacance) | 4 580 | −13 472 | −12 027 | −4 365 | 9 972 |
| Optimiste (prix +3 %/an, sans vacance) | 3 930 | −13 472 | −9 052 | 11 593 | 44 895 |

- Rendement brut : 5,03 %
- Rendement net de charges, scénario central : 3,30 %
- Comparatif placement à 4 %/an, scénario central : placement 78 193 € contre 70 772 € de valeur nette du bien à 10 ans.

## Plan d'apport

Prix visé 160 000 €, déjà épargné 4 000 €, 300 €/mois : apport conseillé 16 000 €, atteint en 40 mois (3 ans et 4 mois).
