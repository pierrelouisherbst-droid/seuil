"use client";

import { useId } from "react";

/** Curseur avec son libellé et sa valeur, vrai <input type="range"> + <label>. */
export function Curseur({
  libelle,
  valeur,
  min,
  max,
  pas,
  onChange,
  suffixe = " €",
  decimales = 0,
}: {
  libelle: string;
  valeur: number;
  min: number;
  max: number;
  pas: number;
  onChange: (v: number) => void;
  suffixe?: string;
  decimales?: number;
}) {
  const id = useId();
  const affiche = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm text-muted">
          {libelle}
        </label>
        <output htmlFor={id} className="font-semibold tabular-nums">
          {affiche.format(valeur)}
          {suffixe}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={pas}
        value={valeur}
        onChange={(e) => onChange(Number(e.target.value))}
        className="block h-11 w-full cursor-pointer"
      />
    </div>
  );
}

/** Groupe de choix exclusifs : des <button> avec aria-pressed. */
export function Choix<T extends string | number | boolean>({
  libelle,
  options,
  valeur,
  onChange,
  colonnes,
}: {
  libelle: string;
  options: { valeur: T; libelle: string }[];
  valeur: T;
  onChange: (v: T) => void;
  /** Classes de grille à la place d'une colonne par option (ex. 2 sur mobile, 4 au-delà). */
  colonnes?: string;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-2">
      <span id={id} className="text-sm text-muted">
        {libelle}
      </span>
      <div
        className={`grid gap-2 ${colonnes ?? ""}`}
        style={colonnes ? undefined : { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      >
        {options.map((o) => {
          const actif = o.valeur === valeur;
          return (
            <button
              key={String(o.valeur)}
              type="button"
              aria-pressed={actif}
              onClick={() => onChange(o.valeur)}
              className={`min-h-12 rounded-[14px] border px-2 text-sm leading-tight font-semibold transition-colors duration-200 ${
                actif ? "border-accent bg-accent text-on-accent" : "border-border bg-surface text-text hover:border-border-strong"
              }`}
            >
              {o.libelle}
            </button>
          );
        })}
      </div>
    </div>
  );
}
