/**
 * Contenu du dossier PDF pour la banque et du visuel story : fonctions pures, sans React.
 * La mise en page vit dans components/ ; ici, seulement ce qu'on écrit.
 */
import {
  arrondirCapacite,
  arrondirMensualite,
  arrondirPrix,
  baremes,
  coutTotalCredit,
  formatEuros,
  formatPourcent,
  projectionLocative,
  scoreBanque,
} from "@/lib/calcul";
import { MENTION_INDICATIVE } from "./mention";
import type { EtatSimulation } from "./etat";
import { financerPrix, projetLocatif, simuler } from "./simulation";

export interface LigneDossier {
  libelle: string;
  valeur: string;
}
export interface SectionDossier {
  titre: string;
  lignes: LigneDossier[];
  /** Phrase à lire avec la section (avertissement, précision). */
  note?: string;
}
export interface Dossier {
  titre: string;
  date: string;
  sections: SectionDossier[];
  pieces: string[];
  lien: string;
  mention: string;
  sources: string[];
}

const pct1 = (v: number) =>
  new Intl.NumberFormat("fr-FR", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v);
const parMois = (v: number) => `${formatEuros(v)} par mois`;
const centaine = (v: number) => Math.round(v / 100) * 100;

export function construireDossier(e: EtatSimulation, { date, url }: { date: Date; url: string }): Dossier {
  const s = simuler(e);
  const revenus = e.revenus + (e.duo ? e.revenus2 : 0);
  const annonce = e.prixAnnonce > 0 ? financerPrix(e, s, e.prixAnnonce) : null;
  const prix = annonce ? e.prixAnnonce : arrondirPrix(s.prix.prix);
  const capital = annonce ? annonce.capital : s.credit.capital;
  const mensualite = annonce ? annonce.mensualite : s.mensualite;
  const pret = annonce ? annonce.pret : s.pret;
  const fraisNotaire = annonce ? annonce.fraisNotaire : s.prix.fraisNotaire;
  const garantie = annonce ? annonce.garantie : s.prix.garantie;

  const score = scoreBanque({
    contrat: e.contrat,
    decouvert: e.decouvert,
    credits: e.typeCredit,
    dejaEpargne: e.apport,
    prixVise: prix,
    moisEpargne: e.moisEpargne,
    revenus,
    creditsMensuels: e.typeCredit === "aucun" ? 0 : e.credits,
    adultes: e.duo ? 2 : 1,
    tauxEndettementMax: baremes.tauxEndettementMax,
  });
  const niveau = (id: string) => score.lignes.find((l) => l.id === id)!.niveau!;
  const detailScore = (l: (typeof score.lignes)[number]) =>
    l.niveau ??
    (l.id === "apport"
      ? `${pct1(l.valeur!)} du prix`
      : l.id === "epargne"
        ? `${l.valeur} mois d'affilée`
        : `${formatEuros(centaine(l.valeur!))} par mois et par adulte`);

  const situation: SectionDossier = {
    titre: "Ma situation",
    lignes: [
      { libelle: "Revenus nets du foyer", valeur: `${parMois(revenus)}${e.duo ? ", à deux" : ""}` },
      { libelle: "Contrat", valeur: niveau("contrat") },
      { libelle: "Crédits en cours", valeur: e.credits > 0 ? parMois(e.credits) : "Aucun" },
      { libelle: "Découvert ces 3 derniers mois", valeur: niveau("decouvert") },
      { libelle: "Apport", valeur: formatEuros(e.apport) },
    ],
  };

  const taux = (mensualite + e.credits) / revenus;
  const projet: SectionDossier = {
    titre: "Mon projet",
    lignes: [
      { libelle: "Bien", valeur: `${e.bien === "neuf" ? "Neuf" : "Ancien"}, ${e.objectif === "loc" ? "investissement locatif" : "résidence principale"}` },
      { libelle: "Prix du bien", valeur: formatEuros(prix) },
      { libelle: "Frais de notaire estimés", valeur: formatEuros(centaine(fraisNotaire)) },
      { libelle: "Garantie du prêt estimée", valeur: formatEuros(centaine(garantie)) },
      { libelle: "Montant à emprunter", valeur: formatEuros(arrondirCapacite(capital)) },
      { libelle: "Durée", valeur: `${e.duree} ans` },
      { libelle: "Taux estimé (hors assurance)", valeur: formatPourcent(s.tauxAnnuel) },
      { libelle: "Mensualité, assurance comprise", valeur: parMois(arrondirMensualite(mensualite)) },
      { libelle: "Part des revenus en crédits", valeur: pct1(taux) },
      { libelle: "Coût total du crédit estimé", valeur: formatEuros(centaine(coutTotalCredit(pret))) },
    ],
    note: s.rienAEmprunter
      ? `Avec les crédits en cours, la règle des ${pct1(baremes.tauxEndettementMax)} est déjà atteinte : rien à emprunter de plus pour l'instant.`
      : annonce?.depasse
        ? `La mensualité est au-dessus de la règle des ${Math.round(baremes.tauxEndettementMax * 100)} % des revenus : il faudra négocier le prix, augmenter l'apport ou allonger la durée.`
        : undefined,
  };

  const sections = [situation, projet];
  if (e.objectif === "loc") {
    const p = projetLocatif(e, s);
    const central = projectionLocative(p, baremes.scenarios.central);
    sections.push({
      titre: "Si je le loue",
      lignes: [
        { libelle: "Loyer attendu", valeur: parMois(e.loyer) },
        { libelle: "Rendement brut", valeur: pct1((e.loyer * 12) / prix) },
        { libelle: "Charges annuelles du propriétaire", valeur: formatEuros(e.taxeFonciere + e.copropriete + e.assurancePno) },
        { libelle: "Effort d'épargne estimé", valeur: parMois(Math.round(central.effortAnnuel / 12)) },
      ],
      note: "Avant impôts, scénario central de Seuil.",
    });
  }
  sections.push({
    titre: "Ma préparation (barème pédagogique Seuil)",
    lignes: [
      { libelle: "Score Seuil", valeur: `${score.total} / 100 · ${score.verdict}` },
      ...score.lignes.map((l) => ({ libelle: l.libelle, valeur: `${l.points} / ${l.max} · ${detailScore(l)}` })),
    ],
    note: "Ce score est un outil pédagogique pour préparer le rendez-vous, pas une décision de banque.",
  });

  return {
    titre: "Mon projet d'achat immobilier",
    date: date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }),
    sections,
    pieces: e.objectif === "loc" ? [...baremes.dossierBanque.pieces, baremes.dossierBanque.pieceLocatif] : baremes.dossierBanque.pieces,
    lien: url,
    mention: MENTION_INDICATIVE,
    sources: [
      `Taux, assurance, frais de notaire et règle d'endettement : barèmes de Seuil, chaque valeur avec sa source (mis à jour le ${baremes.majGlobale}).`,
      "Calculs faits dans le navigateur ; aucune donnée n'est envoyée ni conservée.",
    ],
  };
}

/** Phrase du visuel story : le budget, déjà arrondi au millier. */
export const texteStory = (prix: number) => `Je peux acheter un bien à ${formatEuros(arrondirPrix(prix))}`;
