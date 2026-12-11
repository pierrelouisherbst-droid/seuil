import type { Metadata } from "next";
import { metaPage } from "@/lib/site";
import type { ReactNode } from "react";
import { BadgeAVerifier, BadgeHypothese } from "@/components/fiscalite";
import { Mention, Retour, moisAnnee } from "@/components/ui";
import { baremes, formatEuros, sourcesBaremes, type Profil } from "@/lib/calcul";

export const metadata: Metadata = metaPage("/comment-on-calcule/", "Seuil · Comment on calcule", "Les formules, les taux et les sources utilisés par Seuil, avec leur date de vérification.");

const pct = (v: number, d = 1) =>
  new Intl.NumberFormat("fr-FR", { style: "percent", minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
const jour = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

function Bloc({ id, titre, children }: { id: string; titre: string; children: ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-6 flex-col gap-2.5 rounded-[20px] border border-border bg-surface p-[18px]">
      <h2 className="font-display text-xl font-bold tracking-[-0.5px]">{titre}</h2>
      <div className="flex flex-col gap-2.5 text-[15px] [&_a]:text-accent [&_a:hover]:text-accent-hover">{children}</div>
    </section>
  );
}

/** Une formule, écrite en toutes lettres. */
function Formule({ children }: { children: ReactNode }) {
  return <p className="rounded-[14px] bg-sunken px-4 py-3 text-sm leading-relaxed tabular-nums">{children}</p>;
}

const PROFILS: { id: Profil; libelle: string }[] = [
  { id: "excellent", libelle: "Excellent" },
  { id: "moyen", libelle: "Moyen" },
  { id: "fragile", libelle: "Fragile" },
];
const SOMMAIRE = [
  ["emprunt", "Ce que tu peux emprunter"],
  ["prix", "Le prix du bien"],
  ["apport", "Plan d'apport et score banque"],
  ["locatif", "Si tu loues"],
  ["stress", "Stress tests et placement"],
  ["reperes", "Prix de référence, loyers et carte"],
  ["sources", "Toutes les sources"],
] as const;

export default function CommentOnCalcule() {
  const durees = Object.keys(baremes.grilleTaux.moyen).map(Number);
  const sc = baremes.scenarios;
  const st = baremes.stress;
  const f = baremes.fiscalite;
  const sources = sourcesBaremes();
  const [bas, haut] = baremes.carte.seuilsSurface;

  return (
    <div className="mx-auto w-full max-w-[860px] px-5 pt-5 pb-8 md:px-8 lg:pt-8">
      <Retour href="/" libelle="Retour à l'accueil" />
      <h1 className="mt-[18px] font-display text-[32px] leading-[1.08] font-bold tracking-[-1px] lg:text-[44px]">Comment on calcule</h1>
      <p className="mt-2 text-[15px] text-muted">
        Tout tourne dans ton navigateur, avec des formules simples et des chiffres publics. Chaque valeur vient d&apos;un fichier où elle
        porte sa source et sa date (dernière mise à jour le {jour(baremes.majGlobale)}). Celles marquées <BadgeHypothese /> sont des
        choix de Seuil, faute de chiffre officiel. Celles marquées{" "}
        <BadgeAVerifier /> attendent encore une confirmation.
      </p>

      <nav aria-label="Sommaire" className="mt-[18px]">
        <ul className="flex flex-wrap gap-2">
          {SOMMAIRE.map(([id, l]) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="flex min-h-11 items-center rounded-full border border-border px-4 text-sm text-text no-underline transition-colors hover:border-border-strong"
              >
                {l}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-[18px] flex flex-col gap-3.5">
        <Bloc id="emprunt" titre="Ce que tu peux emprunter">
          <p>
            La banque regarde d&apos;abord la mensualité : tous tes crédits, assurance comprise, ne doivent pas dépasser{" "}
            {pct(baremes.tauxEndettementMax, 0)} de tes revenus nets. C&apos;est la règle du Haut Conseil de stabilité financière (les
            banques peuvent y déroger pour une petite partie de leurs dossiers).
          </p>
          <Formule>
            Mensualité maximale = revenus nets × {pct(baremes.tauxEndettementMax, 0)} − crédits en cours
            <br />
            Capital empruntable = mensualité maximale ÷ (r ÷ (1 − (1 + r)<sup>−n</sup>) + assurance ÷ 12)
            <br />
            avec r = taux annuel ÷ 12, n = durée en mois, assurance = {pct(baremes.tauxAssuranceAnnuel, 2)} du capital par an
          </Formule>
          <p>
            Durée : {baremes.dureeMaxAns} ans au plus, {baremes.dureeMaxDerogatoireAns} ans seulement dans le neuf, la construction ou avec
            des travaux d&apos;au moins {pct(baremes.seuilTravauxDerogatoire, 0)} du coût. Le taux dépend de la durée et de ton profil :
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <caption className="sr-only">Taux annuels hors assurance selon le profil et la durée</caption>
              <thead>
                <tr className="text-left text-muted">
                  <th scope="col" className="py-1.5 font-normal">
                    Profil
                  </th>
                  {durees.map((d) => (
                    <th key={d} scope="col" className="py-1.5 text-right font-normal">
                      {d} ans
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PROFILS.map((p) => (
                  <tr key={p.id} className="border-t border-border">
                    <th scope="row" className="py-2 text-left font-semibold">
                      {p.libelle}
                    </th>
                    {durees.map((d) => (
                      <td key={d} className="py-2 text-right">
                        {pct(baremes.grilleTaux[p.id][d], 2)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-muted">
            Sources : {PROFILS.map((p) => `${p.libelle.toLowerCase()} : ${baremes.sourcesTaux[p.id]}`).join(" ; ")}. On vérifie aussi que le
            taux, frais compris, reste sous le taux d&apos;usure de la Banque de France ({baremes.periodeUsure}).
          </p>
        </Bloc>

        <Bloc id="prix" titre="Le prix du bien">
          <p>Ton budget, c&apos;est ce que tu empruntes plus ton apport. Il paie le bien, les frais de notaire et la garantie du prêt.</p>
          <Formule>
            Prix du bien = (capital + apport − garantie) ÷ (1 + frais de notaire)
            <br />
            garantie = {pct(baremes.tauxGarantie, 0)} du capital ; frais de notaire = {pct(baremes.fraisNotaire.ancien)} dans
            l&apos;ancien, {pct(baremes.fraisNotaire.neuf)} dans le neuf
          </Formule>
          <p className="text-sm text-muted">
            Les frais de notaire sont un ordre de grandeur : ils varient selon le département et le prix. Pour le bien d&apos;une annonce,
            on fait le calcul à l&apos;envers : le prêt couvre ce que ton apport ne paie pas.
          </p>
          <p className="text-sm text-muted">
            Affichage : capacité arrondie à {formatEuros(baremes.arrondis.capacite)}, prix à {formatEuros(baremes.arrondis.prix)},
            mensualités à l&apos;euro. Les calculs, eux, ne sont jamais arrondis en cours de route.
          </p>
        </Bloc>

        <Bloc id="apport" titre="Plan d'apport et score banque">
          <Formule>
            Apport conseillé = {pct(baremes.apportConseillePct, 0)} du prix visé (il couvre à peu près les frais de notaire et la garantie)
            <br />
            Mois d&apos;épargne = (apport conseillé − déjà épargné) ÷ épargne mensuelle, arrondi au mois supérieur
          </Formule>
          <p>
            Le score banque est un barème de points sur 100, écrit en clair : stabilité du contrat, apport, comptes sans découvert, épargne
            régulière, reste à vivre et crédits en cours. Chaque conseil affiche les points qu&apos;il rapporte. C&apos;est un outil pour
            préparer ton rendez-vous, pas la décision d&apos;une banque : chacune a sa grille.{" "}
            <a href="/apport/">Voir le barème complet</a>.
          </p>
        </Bloc>

        <Bloc id="locatif" titre="Si tu loues">
          <Formule>
            Rendement brut = loyer × 12 ÷ prix
            <br />
            Rendement net de charges = (loyer × (12 − mois vides) − charges annuelles) ÷ (prix × (1 + frais de notaire))
            <br />
            Effort annuel = mensualité × 12 + charges − loyer × (12 − mois vides)
            <br />
            Gain net à l&apos;année y = valeur du bien − capital restant dû − apport − effort × y − travaux
          </Formule>
          <p>Trois scénarios, pour ne pas parier sur un seul avenir :</p>
          <ul className="flex flex-col gap-1 text-sm">
            {(["pessimiste", "central", "optimiste"] as const).map((n) => (
              <li key={n}>
                <span className="font-semibold capitalize">{n}</span> : prix {sc[n].croissancePrixAnnuelle >= 0 ? "+" : ""}
                {pct(sc[n].croissancePrixAnnuelle)} par an, {sc[n].moisVacance} mois sans locataire par an
              </li>
            ))}
          </ul>
          <p>
            Après impôts, on compare la location vide (micro-foncier avec {pct(f.microFoncier.abattement, 0)} d&apos;abattement, ou réel),
            le meublé LMNP (micro-BIC ou réel avec amortissement) et le statut du bailleur privé. Prélèvements sociaux :{" "}
            {pct(f.psFoncier)} sur les loyers d&apos;une location vide, {pct(f.psLmnp)} en meublé. La plus-value à la revente est imposée à{" "}
            {pct(f.plusValue.tauxIr, 0)} plus les prélèvements sociaux, avec des abattements selon la durée de détention.
          </p>
        </Bloc>

        <Bloc id="stress" titre="Stress tests et placement">
          <p>Chaque test refait tout le calcul avec un seul coup dur :</p>
          <ul className="flex flex-col gap-1 text-sm">
            <li>{st.vacanceMoisSupplementaires} mois de vacance en plus chaque année ;</li>
            <li>taxe foncière +{pct(st.hausseTaxeFonciere, 0)} ;</li>
            <li>
              {formatEuros(st.travauxMontant)} de travaux imprévus l&apos;année {st.travauxAnnee} ;
            </li>
            <li>prix du bien −{pct(st.baissePrix, 0)}.</li>
          </ul>
          <p>
            Indice de solidité, sur le gain net à {baremes.solidite.horizonAns} ans : « Solide » au-dessus de{" "}
            {formatEuros(baremes.solidite.solide)}, « Correct » au-dessus de {formatEuros(baremes.solidite.correct)}, sinon « Fragile ».
          </p>
          <p>
            Comparatif placement : le même apport et le même effort mensuel placés au rendement que tu choisis (
            {pct(baremes.rendementPlacementDefaut, 0)} par défaut), intérêts composés chaque mois, après impôts du placement, comparés à la
            valeur nette du bien.
          </p>
        </Bloc>

        <Bloc id="reperes" titre="Prix de référence, loyers et carte">
          <p>
            Prix : médiane des prix au m² des ventes DVF des trois dernières années, par commune et par type de bien. On ne garde que les
            ventes simples d&apos;un seul logement, et on ne publie aucune médiane calculée sur moins de 5 ventes.
          </p>
          <p>
            En Alsace et en Moselle, les ventes ne sont pas dans DVF (livre foncier). On reprend les médianes publiées par les notaires :
            la commune si elle en a une, sinon l&apos;intercommunalité, sinon le département. Ces chiffres sont présentés comme une
            hypothèse.
          </p>
          <p>
            Analyse d&apos;annonce : le prix est « au prix du marché » à ±{pct(baremes.analyseAnnonce.toleranceFine, 0)} du repère de la
            commune, ±{pct(baremes.analyseAnnonce.toleranceMoyenne, 0)} quand le repère est moins précis.
          </p>
          <p>
            Loyers : carte des loyers de l&apos;ANIL, loyers d&apos;annonce charges comprises pour un logement non meublé. Ils sont un peu
            plus hauts que les loyers réellement signés : le rendement affiché est donc un peu optimiste.
          </p>
          <p>
            Carte : budget ÷ prix au m² donne la surface achetable, en trois teintes (moins de {bas} m², {bas} à {haut} m², plus de {haut}{" "}
            m²).
          </p>
        </Bloc>

        <Bloc id="sources" titre="Toutes les sources">
          <ul className="flex flex-col divide-y divide-border text-sm">
            {sources.map((s) => (
              <li key={s.chemin} className="flex flex-col gap-0.5 py-2.5">
                <span className="flex flex-wrap items-center gap-2 font-semibold">
                  {s.chemin}
                  {s.aVerifier && <BadgeAVerifier />}
                  {s.hypothese && <BadgeHypothese />}
                </span>
                <span className="text-muted">
                  {s.url ? <a href={s.url}>{s.source}</a> : s.source}
                  {s.verifieLe ? ` · vérifié en ${moisAnnee(s.verifieLe)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </Bloc>
      </div>
      <Mention className="mt-6" />
    </div>
  );
}
