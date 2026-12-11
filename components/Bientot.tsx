import { BoutonLien, Retour } from "@/components/ui";

/** Écran provisoire pour les pages des étapes suivantes : évite les liens cassés. */
export function Bientot({ titre, texte }: { titre: string; texte: string }) {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-5 px-5 pt-5 pb-10">
      <Retour href="/" libelle="Retour à l'accueil" />
      <h1 className="font-display text-[32px] leading-[1.08] font-bold tracking-[-1px]">{titre}</h1>
      <p className="text-muted">{texte}</p>
      <BoutonLien href="/simulateur/">Retour au simulateur</BoutonLien>
    </main>
  );
}
