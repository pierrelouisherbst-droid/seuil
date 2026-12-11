"use client";

import { useState } from "react";
import { MENTION_INDICATIVE } from "@/lib/partage/mention";
import { construireDossier, texteStory } from "@/lib/partage/dossier";
import { encoderEtat, type EtatSimulation } from "@/lib/partage/etat";

const STORY = { largeur: 1080, hauteur: 1920, marge: 96 };

/** Couleur d'un token CSS (déclaré dans globals.css), pour dessiner sur un canvas. */
const token = (nom: string) => getComputedStyle(document.documentElement).getPropertyValue(`--color-${nom}`).trim();

/** Police d'affichage chargée par next/font (Space Grotesk), lue sur un élément qui porte la classe. */
function policeAffichage(): string {
  const el = document.createElement("span");
  el.className = "font-display";
  document.body.appendChild(el);
  const famille = getComputedStyle(el).fontFamily;
  el.remove();
  return famille;
}

/** Coupe un texte en lignes qui tiennent dans la largeur. */
function lignes(ctx: CanvasRenderingContext2D, texte: string, largeur: number): string[] {
  const out: string[] = [];
  let cur = "";
  for (const mot of texte.split(" ")) {
    const essai = cur ? `${cur} ${mot}` : mot;
    if (ctx.measureText(essai).width > largeur && cur) {
      out.push(cur);
      cur = mot;
    } else cur = essai;
  }
  out.push(cur);
  return out;
}

async function dessinerStory(prix: number): Promise<Blob> {
  const { largeur: W, hauteur: H, marge: M } = STORY;
  const famille = policeAffichage();
  // On ne charge que la première police de la liste : une police de secours absente ne doit rien bloquer.
  const premiere = famille.split(",")[0].trim();
  await Promise.allSettled([document.fonts.load(`700 120px ${premiere}`), document.fonts.load(`600 64px ${premiere}`)]);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = token("accent");
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = token("on-accent");
  ctx.textBaseline = "top";

  ctx.font = `700 72px ${famille}`;
  ctx.fillText("seuil", M, M);

  ctx.font = `700 128px ${famille}`;
  const texte = lignes(ctx, texteStory(prix), W - 2 * M);
  const hauteurLigne = 136;
  let y = H / 2 - (texte.length * hauteurLigne) / 2 - 80;
  for (const l of texte) {
    ctx.fillText(l, M, y);
    y += hauteurLigne;
  }
  ctx.font = `600 64px ${famille}`;
  ctx.fillText("Et toi ?", M, y + 48);

  ctx.font = `400 34px ${getComputedStyle(document.body).fontFamily}`;
  const bas = lignes(ctx, MENTION_INDICATIVE, W - 2 * M);
  let yb = H - M - bas.length * 44 - 56;
  ctx.fillText(location.host, M, yb);
  yb += 56;
  for (const l of bas) {
    ctx.fillText(l, M, yb);
    yb += 44;
  }
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error("canvas"))), "image/png"));
}

function telecharger(blob: Blob, nom: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const annule = (e: unknown) => e instanceof DOMException && e.name === "AbortError";

/** Dossier PDF, lien de partage et visuel story : tout est fabriqué dans le navigateur. */
export function Partage({ etat, prix }: { etat: EtatSimulation; prix: number }) {
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState<"" | "pdf" | "story">("");
  const [lienManuel, setLienManuel] = useState("");
  const lien = () => `${location.origin}/resultat/${encoderEtat(etat)}`;

  async function pdf() {
    setEnCours("pdf");
    setMessage("Préparation de ton dossier…");
    try {
      const { telechargerDossier } = await import("@/components/pdf/genererDossier");
      await telechargerDossier(construireDossier(etat, { date: new Date(), url: lien() }));
      setMessage("Dossier téléchargé. Ajoute les pièces de la liste et tu es prêt pour le rendez-vous.");
    } catch {
      setMessage("Le PDF n'a pas pu être fabriqué. Réessaie, ou utilise un autre navigateur.");
    } finally {
      setEnCours("");
    }
  }

  async function partagerLien() {
    const url = lien();
    if (navigator.share) {
      try {
        await navigator.share({ title: "Ma simulation Seuil", url });
        setMessage("");
        return;
      } catch (e) {
        if (annule(e)) return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setLienManuel("");
      setMessage("Lien copié. Il contient ta simulation : rien n'est enregistré ailleurs.");
    } catch {
      setLienManuel(url);
      setMessage("Copie le lien ci-dessous.");
    }
  }

  async function story() {
    setEnCours("story");
    try {
      const blob = await dessinerStory(prix);
      const fichier = new File([blob], "seuil-story.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [fichier] })) {
        try {
          await navigator.share({ files: [fichier] });
          setMessage("");
          return;
        } catch (e) {
          if (annule(e)) return;
        }
      }
      telecharger(blob, "seuil-story.png");
      setMessage("Image téléchargée (1080 × 1920), prête pour ta story.");
    } catch {
      setMessage("L'image n'a pas pu être fabriquée. Réessaie.");
    } finally {
      setEnCours("");
    }
  }

  const bouton =
    "min-h-12 rounded-full px-5 text-sm font-semibold transition-[transform,filter,border-color] duration-200 hover:-translate-y-0.5 disabled:opacity-60 disabled:hover:translate-y-0";
  return (
    <section className="flex flex-col gap-3" aria-label="Dossier et partage">
      <div className="flex items-center gap-3.5">
        <div
          className="flex h-[200px] w-[112px] shrink-0 flex-col justify-between rounded-2xl bg-accent p-3.5 text-on-accent"
          aria-hidden="true"
        >
          <span className="font-display text-sm font-bold">seuil</span>
          <span className="font-display text-[17px] leading-[1.1] font-bold">{texteStory(prix)}</span>
          <span className="text-[10px]">Et toi ?</span>
        </div>
        <div className="flex flex-1 flex-col gap-2.5">
          <button type="button" onClick={pdf} disabled={enCours !== ""} className={`${bouton} bg-accent text-on-accent hover:brightness-105`}>
            {enCours === "pdf" ? "Préparation…" : "Mon dossier PDF pour la banque"}
          </button>
          <button type="button" onClick={partagerLien} className={`${bouton} border border-border-strong text-text hover:border-muted`}>
            Partager le lien
          </button>
          <button type="button" onClick={story} disabled={enCours !== ""} className={`${bouton} border border-border-strong text-text hover:border-muted`}>
            {enCours === "story" ? "Fabrication…" : "Carte pour ma story"}
          </button>
        </div>
      </div>
      <p aria-live="polite" className="min-h-5 text-sm text-muted">
        {message}
      </p>
      {lienManuel && (
        <label className="flex flex-col gap-1 text-sm text-muted">
          Lien de ta simulation
          <input
            readOnly
            value={lienManuel}
            onFocus={(e) => e.target.select()}
            className="min-h-12 rounded-[14px] border border-border bg-surface-2 px-3 text-[15px] text-text"
          />
        </label>
      )}
    </section>
  );
}
