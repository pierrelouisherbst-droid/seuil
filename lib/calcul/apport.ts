/** Plan d'apport : combien mettre de côté, et en combien de temps. */

export interface EntreePlanApport {
  prixVise: number;
  dejaEpargne: number;
  epargneMensuelle: number;
  apportConseillePct: number;
}

export interface ResultatPlanApport {
  apportConseille: number;
  resteAEpargner: number;
  /** Nombre de mois pour l'atteindre ; null si on n'épargne rien chaque mois. */
  mois: number | null;
  annees: number | null;
  moisRestants: number | null;
}

export function planApport(e: EntreePlanApport): ResultatPlanApport {
  const apportConseille = e.apportConseillePct * e.prixVise;
  const resteAEpargner = Math.max(0, apportConseille - e.dejaEpargne);
  let mois: number | null;
  if (resteAEpargner === 0) mois = 0;
  else if (e.epargneMensuelle <= 0) mois = null;
  else mois = Math.ceil(resteAEpargner / e.epargneMensuelle);
  return {
    apportConseille,
    resteAEpargner,
    mois,
    annees: mois === null ? null : Math.floor(mois / 12),
    moisRestants: mois === null ? null : mois % 12,
  };
}
