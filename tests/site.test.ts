import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { PAGES_PUBLIQUES, URL_SITE, metaPage } from "@/lib/site";

describe("Référencement", () => {
  it("chaque page a une adresse de référence sans paramètres", () => {
    for (const chemin of PAGES_PUBLIQUES) {
      const m = metaPage(chemin, "Titre");
      expect(m.alternates?.canonical).toBe(chemin);
      expect(String(m.alternates?.canonical)).not.toMatch(/[?#]/);
      expect(m.description).toBeTruthy();
      expect(JSON.stringify(m.openGraph)).toContain("/og.png");
    }
  });

  it("le plan du site liste toutes les pages publiques, en adresse complète", () => {
    const s = sitemap();
    expect(s.map((e) => e.url)).toEqual(PAGES_PUBLIQUES.map((c) => `${URL_SITE}${c}`));
    expect(URL_SITE).toMatch(/^https:\/\/[^/]+$/);
  });
});
