/** Arrondis d'affichage uniquement : jamais dans les calculs intermédiaires. */
import { baremes } from "./baremes";

const auPas = (valeur: number, pas: number): number => Math.round(valeur / pas) * pas;

export const arrondirCapacite = (v: number): number => auPas(v, baremes.arrondis.capacite);
export const arrondirPrix = (v: number): number => auPas(v, baremes.arrondis.prix);
export const arrondirMensualite = (v: number): number => auPas(v, baremes.arrondis.mensualite);

const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const pourcent = new Intl.NumberFormat("fr-FR", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** « 153 500 € » (espaces insécables, comme le veut la typographie française). */
export const formatEuros = (v: number): string => euros.format(v);
/** « 5,03 % » */
export const formatPourcent = (v: number): string => pourcent.format(v);

const eurosM2 = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Loyer au m² : « 12,50 €/m² ». */
export const formatEurosM2 = (v: number): string => `${eurosM2.format(v)}/m²`;
