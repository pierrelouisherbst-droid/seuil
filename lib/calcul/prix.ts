/** Prix du bien possible à partir du capital et de l'apport. */

export interface EntreePrix {
  capital: number;
  apport: number;
  tauxGarantie: number;
  /** Frais de notaire en part du prix (ancien ou neuf). */
  fraisNotaire: number;
}

export interface ResultatPrix {
  prix: number;
  garantie: number;
  fraisNotaire: number;
  /** Budget total = capital + apport = prix + frais de notaire + garantie. */
  budgetTotal: number;
}

/** prix = (capital + apport − garantie) / (1 + frais_notaire), garantie = taux_garantie × capital. */
export function prixBienPossible(e: EntreePrix): ResultatPrix {
  const garantie = e.tauxGarantie * e.capital;
  const prix = Math.max(0, (e.capital + e.apport - garantie) / (1 + e.fraisNotaire));
  return {
    prix,
    garantie,
    fraisNotaire: prix * e.fraisNotaire,
    budgetTotal: e.capital + e.apport,
  };
}
