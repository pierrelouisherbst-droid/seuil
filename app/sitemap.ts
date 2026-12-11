import type { MetadataRoute } from "next";
import { baremes } from "@/lib/calcul";
import { PAGES_PUBLIQUES, URL_SITE } from "@/lib/site";

// Généré au build (export statique) : /sitemap.xml
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES_PUBLIQUES.map((chemin) => ({
    url: `${URL_SITE}${chemin}`,
    lastModified: baremes.majGlobale,
    priority: chemin === "/" ? 1 : 0.6,
  }));
}
