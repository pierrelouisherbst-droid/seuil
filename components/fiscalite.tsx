/** Libellés et avertissements de la fiscalité locative, partagés par le résultat et les projections. */
import { baremes, type NiveauLoyer, type Regime } from "@/lib/calcul";

export const NOMS_REGIMES: Record<Regime, string> = {
  vide: "Location vide",
  lmnp: "Meublé (LMNP)",
  bailleur: "Bailleur privé",
};

export const NIVEAUX: Record<NiveauLoyer, string> = {
  intermediaire: "Intermédiaire",
  social: "Social",
  tres_social: "Très social",
};

const pct = (v: number) => new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 1 }).format(v);

export function BadgeAVerifier() {
  return (
    <span className="ml-2 inline-block rounded-full border border-data-orange px-2 py-px align-middle text-[11px] font-semibold text-data-orange">
      À vérifier
    </span>
  );
}

export function BadgeHypothese() {
  return (
    <span className="ml-2 inline-block rounded-full border border-border px-2 py-px align-middle text-[11px] font-semibold text-muted">
      Hypothèse de Seuil
    </span>
  );
}

/** Ce que le calcul du bailleur privé suppose, dit franchement. */
export function AvertissementBailleur({ bien }: { bien: "neuf" | "ancien" }) {
  const b = baremes.fiscalite.bailleurPrive;
  return (
    <div role="note" className="rounded-[14px] border border-data-orange p-3 text-[13px]">
      <p className="font-semibold text-data-orange">Bailleur privé : chiffres à vérifier</p>
      <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-4 text-muted">
        <li>
          Statut tout neuf (loi de finances 2026). Les paramètres viennent de sites spécialisés ({b.source.replace(/^.*d'après /, "")}), pas
          encore du texte officiel.
        </li>
        <li>
          Tu t&apos;engages à louer {b.engagementAns} ans avec un loyer plafonné. Les plafonds dépendent de la zone et ne sont pas encore
          dans Seuil : vérifie que ton loyer les respecte. Si tu revends avant, l&apos;avantage est perdu (on le compte comme ça).
        </li>
        {bien === "ancien" && (
          <li>
            Dans l&apos;ancien, il faut des travaux d&apos;au moins {pct(b.seuilTravauxAncien)} du coût total (les sources disent 20 % ou
            30 % : on retient le plus prudent). Leur coût n&apos;est pas dans cette simulation.
          </li>
        )}
        <li>
          Choix prudents : l&apos;amortissement ne crée pas de déficit, sa part inutilisée est perdue, et il est ajouté à la plus-value à
          la revente.
        </li>
      </ul>
    </div>
  );
}
