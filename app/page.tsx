import type { Metadata } from "next";
import Link from "next/link";
import { Apparition, Barre, NombreAnime } from "@/components/motion";
import { BoutonLien, Logo, MENTION_INDICATIVE, moisAnnee } from "@/components/ui";
import { arrondirCapacite, arrondirPrix, baremes, formatEuros, formatPourcent } from "@/lib/calcul";
import { calculerExemple } from "@/lib/exemple";
import { metaPage } from "@/lib/site";

export const metadata: Metadata = metaPage("/", "Seuil · Combien tu peux vraiment acheter");

const pourcent = (v: number, decimales = 0) =>
  new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: decimales, minimumFractionDigits: decimales }).format(v);
const centaine = (v: number) => Math.round(v / 100) * 100;

const ENTREES = [
  {
    num: "01",
    href: "/apport/",
    titre: "Je prépare mon apport",
    texte: "Combien mettre de côté chaque mois pour atteindre le bien que tu veux, et ce que la banque regarde vraiment.",
    inclus: "Plan d'épargne · Score banque · Parcours d'achat",
  },
  {
    num: "02",
    href: "/simulateur/",
    titre: "J'ai un apport, je simule",
    texte: "Tu renseignes ta situation, tu vois ce que tu peux acheter et ce que ça te rapporte sur 1, 5 et 10 ans.",
    inclus: "Capacité · Résidence ou locatif · Stress tests",
  },
  {
    num: "03",
    href: "/annonce/",
    titre: "J'ai trouvé un bien",
    texte: "Colle le texte de l'annonce : prix comparé au quartier, coût mensuel réel et rentabilité en quelques secondes.",
    inclus: "Prix du marché · Alerte DPE · Rendement",
  },
];

const FONCTIONS = [
  { t: "Capacité d'emprunt", d: `Aux taux du jour, règle des ${pourcent(baremes.tauxEndettementMax)} incluse.` },
  { t: "Plan d'apport", d: "Combien épargner par mois, et pendant combien de temps." },
  { t: "Score banque", d: "Ta note sur 100 et comment la faire monter." },
  { t: "Résidence ou locatif", d: "Acheter ou louer, vide, meublé ou bailleur privé." },
  { t: "Projections 1, 5, 10 ans", d: "Trois scénarios, tous les frais et impôts." },
  { t: "Stress tests", d: "Perte d'emploi, vacance, travaux : ton projet tient ?" },
  { t: "Immobilier ou placement", d: "Ce que donnerait ton apport placé ailleurs." },
  { t: "Acheter à deux", d: "En couple ou entre amis, avec la part de chacun." },
  { t: "Où acheter", d: "La carte de ce que ton budget permet, ville par ville." },
  { t: "Dossier et partage", d: "PDF pour la banque et lien à envoyer." },
];

export default function Accueil() {
  const ex = calculerExemple();
  const mois = moisAnnee(baremes.majGlobale);
  const capacite = arrondirCapacite(ex.credit.capital);
  const frais = ex.prix.fraisNotaire + ex.prix.garantie;
  const total = ex.prix.budgetTotal;

  const regles = [
    { v: pourcent(baremes.tauxEndettementMax), l: "d'endettement maximum, assurance comprise" },
    { v: `${baremes.dureeMaxAns} ans`, l: `de durée maximum (${baremes.dureeMaxDerogatoireAns} ans dans le neuf ou avec travaux)` },
    { v: formatPourcent(ex.tauxAnnuel), l: `taux moyen négocié sur ${ex.dureeAns} ans, ${mois}` },
    { v: `≈ ${pourcent(baremes.fraisNotaire.ancien, 1)}`, l: "de frais de notaire dans l'ancien" },
  ];

  return (
    <div className="mx-auto max-w-[1200px] px-5 md:px-8">
      <header className="flex items-center justify-between gap-4 py-5 md:py-7">
        <Logo />
        <nav aria-label="Navigation principale" className="flex items-center gap-7 text-[15px]">
          <Link href="/apport/" className="hidden text-muted no-underline hover:text-text md:inline">
            Préparer mon apport
          </Link>
          <Link href="/annonce/" className="hidden text-muted no-underline hover:text-text md:inline">
            Analyser une annonce
          </Link>
          <a href="#regles" className="hidden text-muted no-underline hover:text-text lg:inline">
            Les règles du jeu
          </a>
          <BoutonLien href="/simulateur/" className="px-5! py-3!">
            <span className="md:hidden">Simuler</span>
            <span className="hidden md:inline">Lancer une simulation</span>
          </BoutonLien>
        </nav>
      </header>

      <main>
        <section className="flex flex-wrap items-center gap-10 pt-8 pb-16 md:gap-14 md:pt-[72px] md:pb-24">
          <div className="min-w-0 flex-[1_1_520px]">
            <Apparition>
              <p className="inline-flex items-center gap-2.5 rounded-full border border-border px-3.5 py-1.5 text-sm text-muted">
                <span className="size-2 animate-pulse rounded-full bg-accent" aria-hidden="true" />
                Taux et barèmes à jour · {mois}
              </p>
            </Apparition>
            <Apparition delai={0.1}>
              <h1 className="mt-6 font-display text-[40px] leading-[1.04] font-bold tracking-[-1.2px] md:text-[56px] lg:text-[68px] lg:tracking-[-2px]">
                Combien tu peux vraiment acheter, <span className="text-accent">aujourd&apos;hui</span>&nbsp;?
              </h1>
            </Apparition>
            <Apparition delai={0.2}>
              <p className="mt-6 max-w-[540px] text-lg text-muted md:text-xl">
                Capacité d&apos;emprunt aux taux du jour, frais, aides, fiscalité et projections sur 10 ans. Sans compte, sans
                inscription : rien n&apos;est stocké.
              </p>
            </Apparition>
            <Apparition delai={0.3} className="mt-9 flex flex-wrap gap-3.5">
              <BoutonLien href="/simulateur/" className="w-full text-[17px] sm:w-auto">
                Je simule mon achat
              </BoutonLien>
              <BoutonLien href="/annonce/" variante="secondaire" className="w-full text-[17px] font-medium sm:w-auto">
                J&apos;ai trouvé un bien
              </BoutonLien>
            </Apparition>
          </div>

          <Apparition delai={0.45} className="min-w-0 flex-[1_1_400px] rounded-3xl border border-border bg-surface p-6 md:p-8">
            <div className="flex items-center justify-between text-sm text-muted">
              <span>Capacité d&apos;emprunt</span>
              <span>
                {ex.dureeAns} ans · {formatPourcent(ex.tauxAnnuel)}
              </span>
            </div>
            <p className="mt-1.5 font-display text-[44px] font-bold tracking-[-1.5px] md:text-[56px]">
              <NombreAnime valeur={capacite} pas={100} dureeInitiale={1.6} />
            </p>
            <p className="text-[15px] text-muted">
              pour {formatEuros(ex.revenusNetsMensuels)} nets par mois et {formatEuros(ex.apport)} d&apos;apport
            </p>
            <div className="mt-7 flex flex-col gap-3.5">
              {[
                { l: "Prêt bancaire", v: formatEuros(capacite), part: ex.credit.capital / total, c: "accent" as const },
                { l: "Apport", v: formatEuros(ex.apport), part: ex.apport / total, c: "data-blue" as const },
                { l: "Frais de notaire et garantie", v: `− ${formatEuros(centaine(frais))}`, part: frais / total, c: "data-orange" as const },
              ].map((b) => (
                <div key={b.l}>
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span>{b.l}</span>
                    <span className="text-muted tabular-nums">{b.v}</span>
                  </div>
                  <Barre part={b.part} couleur={b.c} />
                </div>
              ))}
            </div>
            <div className="mt-7 flex items-baseline justify-between border-t border-border pt-5">
              <span className="text-muted">Prix du bien possible</span>
              <span className="font-display text-[28px] font-bold text-accent tabular-nums">{formatEuros(arrondirPrix(ex.prix.prix))}</span>
            </div>
            <p className="mt-3 text-xs text-muted">Exemple calculé avec les barèmes du site. {MENTION_INDICATIVE}</p>
          </Apparition>
        </section>

        <section aria-labelledby="titre-entrees" className="pb-16 md:pb-24">
          <Apparition>
            <h2 id="titre-entrees" className="font-display text-[32px] font-bold tracking-[-1px] md:text-[40px]">
              Tu en es où&nbsp;?
            </h2>
            <p className="mt-2.5 mb-9 text-lg text-muted">Choisis ton point de départ, on s&apos;occupe du reste.</p>
          </Apparition>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-5">
            {ENTREES.map((e, i) => (
              <Apparition key={e.num} delai={i * 0.08}>
                <Link
                  href={e.href}
                  className="group flex h-full flex-col gap-3.5 rounded-[20px] border border-border bg-surface p-6 text-text no-underline transition-[transform,border-color,background-color] duration-250 hover:-translate-y-1 hover:border-accent hover:bg-surface-hover md:p-7"
                >
                  <span className="flex items-center justify-between">
                    <span className="font-display text-[15px] text-accent">{e.num}</span>
                    <span className="text-[22px] text-muted group-hover:text-accent" aria-hidden="true">
                      →
                    </span>
                  </span>
                  <span className="font-display text-[26px] font-semibold tracking-[-0.5px]">{e.titre}</span>
                  <span className="text-muted">{e.texte}</span>
                  <span className="mt-auto border-t border-border pt-3.5 text-sm">{e.inclus}</span>
                </Link>
              </Apparition>
            ))}
          </div>
        </section>

        <section aria-labelledby="titre-fonctions" className="pb-16 md:pb-24">
          <Apparition>
            <h2 id="titre-fonctions" className="mb-9 font-display text-[32px] font-bold tracking-[-1px] md:text-[40px]">
              Tout ce que Seuil calcule pour toi
            </h2>
          </Apparition>
          <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
            {FONCTIONS.map((f, i) => (
              <li key={f.t} className="rounded-2xl border border-track bg-sunken p-[22px] transition-colors hover:border-border-strong">
                <span className="font-display text-sm text-accent">{String(i + 1).padStart(2, "0")}</span>
                <span className="mt-2 block text-[17px] font-semibold">{f.t}</span>
                <span className="mt-1.5 block text-[15px] text-muted">{f.d}</span>
              </li>
            ))}
          </ol>
        </section>

        <section id="regles" aria-labelledby="titre-regles" className="scroll-mt-6 pb-16 md:pb-24">
          <Apparition>
            <h2 id="titre-regles" className="font-display text-[32px] font-bold tracking-[-1px] md:text-[40px]">
              Les règles du jeu, à jour
            </h2>
            <p className="mt-2.5 mb-9 text-lg text-muted">
              Ce que les banques appliquent en ce moment. Chaque chiffre est daté et sourcé dans le simulateur.
            </p>
          </Apparition>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {regles.map((r) => (
              <div key={r.l} className="flex flex-col border-t-2 border-accent pt-[18px]">
                <dt className="order-2 text-[15px] text-muted">{r.l}</dt>
                <dd className="order-1 font-display text-[40px] font-bold tracking-[-1.5px] md:text-5xl">{r.v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <Apparition
          as="section"
          className="mb-16 flex flex-wrap items-center gap-6 rounded-3xl border border-border bg-surface p-6 md:mb-[72px] md:gap-8 md:p-10"
        >
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none" className="stroke-accent" strokeWidth="2.4" aria-hidden="true">
            <rect x="10" y="21" width="28" height="20" rx="4" />
            <path d="M16 21v-6a8 8 0 0 1 16 0v6" />
          </svg>
          <div className="min-w-0 flex-[1_1_420px]">
            <h2 className="font-display text-[26px] font-semibold">Rien ne quitte ton téléphone</h2>
            <p className="mt-1.5 text-muted">
              Pas de compte, pas d&apos;email, pas de notifications. Les calculs tournent dans ton navigateur. Pour partager une
              simulation, tu envoies un simple lien.
            </p>
          </div>
          <BoutonLien href="/simulateur/" className="w-full sm:w-auto">
            Commencer
          </BoutonLien>
        </Apparition>
      </main>

      <footer className="flex flex-col gap-3 border-t border-track pt-7 pb-10 text-sm text-muted md:flex-row md:flex-wrap md:justify-between">
        <p>
          {MENTION_INDICATIVE} Barèmes : {mois}.
        </p>
        <p>Sources : HCSF (règles de crédit), baromètre Meilleurtaux (taux).</p>
        <p>seuil · Mentions légales à venir</p>
      </footer>
    </div>
  );
}
