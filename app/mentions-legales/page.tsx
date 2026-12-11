import type { Metadata } from "next";
import { metaPage } from "@/lib/site";
import type { ReactNode } from "react";
import site from "@/data/site.json";
import { Mention, Retour, moisAnnee } from "@/components/ui";

export const metadata: Metadata = metaPage("/mentions-legales/", "Seuil · Mentions légales");

function Bloc({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-[20px] border border-border bg-surface p-[18px]">
      <h2 className="font-semibold">{titre}</h2>
      <div className="flex flex-col gap-2 text-[15px] text-muted [&_a]:text-accent [&_a:hover]:text-accent-hover">{children}</div>
    </section>
  );
}

export default function MentionsLegales() {
  const h = site.hebergeur;
  const contact = site.editeur.contact as string | null;
  return (
    <div className="mx-auto w-full max-w-[760px] px-5 pt-5 pb-8 md:px-8 lg:pt-8">
      <Retour href="/" libelle="Retour à l'accueil" />
      <h1 className="mt-[18px] font-display text-[32px] leading-[1.08] font-bold tracking-[-1px] lg:text-[44px]">Mentions légales</h1>
      <p className="mt-2 text-sm text-muted">Mises à jour en {moisAnnee(site.mentions_maj)}.</p>

      <div className="mt-[18px] flex flex-col gap-3.5">
        <Bloc titre="Qui édite Seuil">
          <p>
            {site.editeur.statut} Conformément à l&apos;article 1-1, II de la loi n° 2004-575 du 21 juin 2004 pour la confiance dans
            l&apos;économie numérique, son identité a été communiquée à l&apos;hébergeur.
          </p>
          {contact && (
            <p>
              Contact : <a href={`mailto:${contact}`}>{contact}</a>
            </p>
          )}
        </Bloc>

        <Bloc titre="Hébergeur">
          <p>
            {h.nom}, {h.adresse}. <a href={h.site}>{h.site.replace("https://", "")}</a>
          </p>
        </Bloc>

        <Bloc titre="Tes données">
          <p>
            Seuil n&apos;a ni compte, ni base de données, ni formulaire envoyé. Tous les calculs tournent dans ton navigateur. Le texte
            d&apos;une annonce que tu colles est analysé sur ton appareil et n&apos;en sort jamais.
          </p>
          <p>
            Pas de cookie, pas de mesure d&apos;audience, pas de publicité. Ta simulation n&apos;existe que dans l&apos;adresse de la page :
            quand tu partages le lien, la personne qui le reçoit voit les chiffres que tu as saisis (revenus, apport). Partage-le
            seulement avec qui tu veux.
          </p>
          <p>
            Comme tout hébergeur, Vercel enregistre des journaux techniques (adresse IP, page demandée) pour faire fonctionner et
            protéger le service, selon <a href={h.confidentialite}>sa politique de confidentialité</a>. Seuil ne s&apos;en sert pas pour
            suivre les visiteurs.
          </p>
        </Bloc>

        <Bloc titre="Ce que Seuil n'est pas">
          <p>
            Seuil est un outil pédagogique. Ce n&apos;est ni une banque, ni un courtier, ni un conseiller en investissement : les résultats
            sont des simulations indicatives, qui ne remplacent ni une offre de prêt ni un conseil personnalisé. Seuil ne touche aucune
            commission et ne contient aucun lien rémunéré.
          </p>
        </Bloc>

        <Bloc titre="Données utilisées">
          <p>
            Prix de vente : DVF (demandes de valeurs foncières), DGFiP, data.gouv.fr, Licence Ouverte 2.0. Seuls des prix médians par
            commune sont affichés, jamais une vente individuelle.
          </p>
          <p>
            Bas-Rhin, Haut-Rhin, Moselle : repères indicatifs tirés des publications de Notaires de France – Notaires Alsace Moselle,
            cités avec leur source, présentés comme une hypothèse.
          </p>
          <p>
            Loyers : « Carte des loyers », ministère du Logement, Licence Ouverte 2.0. Estimations ANIL, à partir des données du Groupe
            SeLoger et de leboncoin.
          </p>
          <p>Contours des communes : Etalab, contours administratifs (IGN Admin Express), Licence Ouverte 2.0.</p>
          <p>
            Taux, plafonds et fiscalité : voir <a href="/comment-on-calcule/">comment on calcule</a>, où chaque valeur a sa source et sa
            date.
          </p>
          <p>Polices Inter et Space Grotesk, sous licence SIL Open Font License, servies par le site lui-même.</p>
        </Bloc>
      </div>
      <Mention className="mt-6" />
    </div>
  );
}
