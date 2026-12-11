"use client";

import { useMemo, useRef, useState } from "react";
import { useInView } from "framer-motion";
import Link from "next/link";
import { Choix, Curseur } from "@/components/champs";
import { NombreAnime } from "@/components/motion";
import { BoutonLien, Mention, Retour } from "@/components/ui";
import {
  arrondirCapacite,
  arrondirMensualite,
  arrondirPrix,
  baremes,
  capaciteEmprunt,
  formatPourcent,
  prixBienPossible,
  tauxPourProfil,
  type Profil,
  type TypeBien,
} from "@/lib/calcul";

type Objectif = "rp" | "loc";
const DUREES = [15, 20, 25] as const;

/** Une seule fonction de calcul, pure : l'écran ne fait qu'afficher ce qu'elle renvoie. */
function calculer(s: {
  duo: boolean;
  rev: number;
  rev2: number;
  cred: number;
  app: number;
  duree: number;
  profil: Profil;
  bien: TypeBien;
}) {
  const tauxAnnuel = tauxPourProfil(s.profil, s.duree);
  const credit = capaciteEmprunt({
    revenusNetsMensuels: s.rev + (s.duo ? s.rev2 : 0),
    creditsEnCours: s.cred,
    tauxAnnuel,
    dureeAns: s.duree,
    tauxAssuranceAnnuel: baremes.tauxAssuranceAnnuel,
    tauxEndettementMax: baremes.tauxEndettementMax,
  });
  const prix = prixBienPossible({
    capital: credit.capital,
    apport: s.app,
    tauxGarantie: baremes.tauxGarantie,
    fraisNotaire: baremes.fraisNotaire[s.bien],
  });
  return { tauxAnnuel, credit, prix };
}

export default function Simulateur() {
  const [obj, setObj] = useState<Objectif>("rp");
  const [duo, setDuo] = useState(false);
  const [rev, setRev] = useState(2400);
  const [rev2, setRev2] = useState(2000);
  const [cred, setCred] = useState(0);
  const [app, setApp] = useState(15_000);
  const [duree, setDuree] = useState<number>(25);
  const [profil, setProfil] = useState<Profil>("moyen");
  const [bien, setBien] = useState<TypeBien>("ancien");
  const [primo, setPrimo] = useState(true);

  const r = useMemo(
    () => calculer({ duo, rev, rev2, cred, app, duree, profil, bien }),
    [duo, rev, rev2, cred, app, duree, profil, bien],
  );
  const capacite = arrondirCapacite(r.credit.capital);
  const prix = arrondirPrix(r.prix.prix);
  const mensualite = arrondirMensualite(r.credit.mensualiteHorsAssurance + r.credit.assuranceMensuelle);
  const rienAEmprunter = r.credit.mensualiteMax === 0;

  // Sur mobile, le résultat complet est en bas : une barre collée en bas de l'écran
  // le montre en direct tant que la carte n'est pas visible.
  const refResultat = useRef<HTMLElement>(null);
  const resultatVisible = useInView(refResultat, { amount: 0.3 });

  return (
    <div className="mx-auto w-full max-w-[1100px] px-5 pt-5 pb-8 md:px-8 lg:pt-8">
      <div className="flex items-center gap-3">
        <Retour href="/" libelle="Retour à l'accueil" />
        <span className="text-sm text-muted">Étape 2 sur 3 · environ 2 minutes</span>
      </div>

      <h1 className="mt-[18px] font-display text-[32px] leading-[1.08] font-bold tracking-[-1px] lg:text-[44px]">Ta situation</h1>

      <div className="mt-[18px] grid gap-[18px] lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-10">
        <form className="flex flex-col gap-[18px]" onSubmit={(e) => e.preventDefault()} aria-label="Ta situation">
          <Choix
            libelle="Ton projet"
            valeur={obj}
            onChange={setObj}
            options={[
              { valeur: "rp", libelle: "Y habiter" },
              { valeur: "loc", libelle: "Le louer" },
            ]}
          />
          <Choix
            libelle="J'achète"
            valeur={duo}
            onChange={setDuo}
            options={[
              { valeur: false, libelle: "Seul" },
              { valeur: true, libelle: "À deux" },
            ]}
          />

          <section className="flex flex-col gap-3.5 rounded-[20px] border border-border bg-surface p-[18px]">
            <Curseur libelle="Tes revenus nets par mois" valeur={rev} min={1200} max={6000} pas={50} onChange={setRev} />
            {duo && (
              <div>
                <Curseur libelle="Revenus du co-emprunteur" valeur={rev2} min={0} max={6000} pas={50} onChange={setRev2} />
                <p className="mt-1 text-[13px] text-muted">Répartition de l&apos;apport et des parts : on la règle sur l&apos;écran résultat.</p>
              </div>
            )}
            <Curseur libelle="Crédits en cours par mois" valeur={cred} min={0} max={800} pas={10} onChange={setCred} />
            <div>
              <Curseur libelle="Ton apport" valeur={app} min={0} max={80_000} pas={1000} onChange={setApp} />
              <Link href="/apport/" className="text-[13px] text-accent hover:text-accent-hover">
                Pas encore d&apos;apport ? Calcule combien épargner
              </Link>
            </div>
          </section>

          <Choix
            libelle="Durée du prêt"
            valeur={duree}
            onChange={setDuree}
            options={DUREES.map((d) => ({ valeur: d, libelle: `${d} ans` }))}
          />

          <div className="flex flex-col gap-2">
            <Choix
              libelle="Ton profil emprunteur"
              valeur={profil}
              onChange={setProfil}
              options={[
                { valeur: "excellent", libelle: "Excellent" },
                { valeur: "moyen", libelle: "Moyen" },
                { valeur: "fragile", libelle: "Fragile" },
              ]}
            />
            <p className="text-[13px] text-muted">
              Taux retenu : <span className="text-text tabular-nums">{formatPourcent(r.tauxAnnuel)}</span> hors assurance.
              Source : {baremes.sourcesTaux[profil]}.
            </p>
          </div>

          <Choix
            libelle="Type de bien"
            valeur={bien}
            onChange={setBien}
            options={[
              { valeur: "ancien", libelle: "Ancien" },
              { valeur: "neuf", libelle: "Neuf" },
            ]}
          />

          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" checked={primo} onChange={() => setPrimo(!primo)} className="size-[22px] shrink-0 accent-accent" />
            Je n&apos;ai jamais été propriétaire de ma résidence principale
          </label>
        </form>

        <aside aria-label="Ton résultat" className="lg:sticky lg:top-6">
          <section
            ref={refResultat}
            aria-live="polite"
            className="flex flex-col gap-3 rounded-[20px] border border-accent bg-surface p-[18px] lg:p-6"
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-muted">Tu peux emprunter</span>
              <span className="font-display text-[30px] font-bold">
                <NombreAnime valeur={capacite} pas={500} dureeInitiale={0} />
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-muted">Prix du bien possible</span>
              <span className="font-display text-2xl font-bold text-accent">
                <NombreAnime valeur={prix} pas={1000} dureeInitiale={0} />
              </span>
            </div>
            <div className="flex justify-between gap-3 text-sm">
              <span className="text-muted">Mensualité, assurance comprise</span>
              <span className="tabular-nums">
                <NombreAnime valeur={mensualite} dureeInitiale={0} />
              </span>
            </div>

            {rienAEmprunter && (
              <p className="rounded-[10px] border border-data-orange px-3 py-2 text-[13px]">
                Avec {cred} € de crédits par mois, la banque ne peut rien te prêter de plus : la règle des{" "}
                {Math.round(baremes.tauxEndettementMax * 100)} % est déjà atteinte. Rembourse un crédit en cours ou ajoute des
                revenus pour débloquer ton projet.
              </p>
            )}
            {primo && obj === "rp" && !rienAEmprunter && (
              <p className="rounded-[10px] bg-accent px-3 py-2 text-[13px] text-on-accent">
                Tu pourrais avoir droit au prêt à taux zéro : on le vérifie sur l&apos;écran suivant.
              </p>
            )}

            <BoutonLien href="/resultat/" className="mt-1 w-full text-base">
              Voir mon résultat complet
            </BoutonLien>
            <Mention className="mt-1" />
          </section>
        </aside>
      </div>

      <div
        aria-hidden="true"
        className={`fixed inset-x-0 bottom-0 z-10 border-t border-border bg-surface/95 px-5 py-3 backdrop-blur transition-[transform,opacity] duration-300 lg:hidden ${
          resultatVisible ? "pointer-events-none translate-y-full opacity-0" : "translate-y-0 opacity-100"
        }`}
      >
        <div className="mx-auto flex max-w-[600px] items-center justify-between gap-4 text-sm">
          <span className="text-muted">
            Tu peux emprunter{" "}
            <span className="font-display text-base font-bold text-text">
              <NombreAnime valeur={capacite} pas={500} dureeInitiale={0} />
            </span>
          </span>
          <span className="text-muted">
            prix{" "}
            <span className="font-display text-base font-bold text-accent">
              <NombreAnime valeur={prix} pas={1000} dureeInitiale={0} />
            </span>
          </span>
        </div>
      </div>
      {/* place pour la barre du bas sur mobile */}
      <div className="h-14 lg:hidden" />
    </div>
  );
}
