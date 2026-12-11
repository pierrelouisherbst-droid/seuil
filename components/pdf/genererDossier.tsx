/**
 * Dossier PDF pour la banque, fabriqué dans le navigateur avec @react-pdf/renderer (licence MIT).
 * Ce module n'est chargé qu'au clic sur le bouton (import dynamique) : il ne pèse pas sur la page.
 * Papier blanc pour l'impression ; couleurs reprises des tokens (on-accent pour le texte, accent pour le bandeau).
 */
import { Document, Link, Page, StyleSheet, Text, View, pdf } from "@react-pdf/renderer";
import type { Dossier } from "@/lib/partage/dossier";

const TOKENS = { accent: "#C8F031", onAccent: "#0B0E13", border: "#263040" };

// Helvetica (police intégrée aux lecteurs PDF) ne connaît pas l'espace fine insécable de fr-FR.
const t = (s: string) => s.replace(/\u202f/g, "\u00a0");

const st = StyleSheet.create({
  page: { padding: 40, fontFamily: "Helvetica", fontSize: 10, color: TOKENS.onAccent, lineHeight: 1.4 },
  bandeau: { backgroundColor: TOKENS.accent, borderRadius: 10, padding: 14, marginBottom: 18 },
  marque: { fontFamily: "Helvetica-Bold", fontSize: 12 },
  titre: { fontFamily: "Helvetica-Bold", fontSize: 20, lineHeight: 1.2, marginTop: 8 },
  date: { fontSize: 10, marginTop: 6 },
  section: { marginBottom: 14 },
  h2: { fontFamily: "Helvetica-Bold", fontSize: 12, marginBottom: 6 },
  ligne: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3, borderBottomWidth: 0.5, borderBottomColor: TOKENS.border, borderBottomStyle: "solid" },
  libelle: { opacity: 0.7, maxWidth: "55%" },
  valeur: { fontFamily: "Helvetica-Bold", textAlign: "right", maxWidth: "45%" },
  note: { marginTop: 5, fontSize: 9, opacity: 0.75 },
  puce: { flexDirection: "row", marginBottom: 2 },
  pied: { marginTop: 8, fontSize: 8, opacity: 0.7 },
  lien: { color: TOKENS.onAccent, fontSize: 8 },
});

function DossierPdf({ d }: { d: Dossier }) {
  return (
    <Document title={t(d.titre)} author="Seuil" language="fr">
      <Page size="A4" style={st.page}>
        <View style={st.bandeau}>
          <Text style={st.marque}>seuil</Text>
          <Text style={st.titre}>{t(d.titre)}</Text>
          <Text style={st.date}>Dossier de présentation pour la banque · {t(d.date)}</Text>
        </View>

        {d.sections.map((s) => (
          <View key={s.titre} style={st.section} wrap={false}>
            <Text style={st.h2}>{t(s.titre)}</Text>
            {s.lignes.map((l) => (
              <View key={l.libelle} style={st.ligne}>
                <Text style={st.libelle}>{t(l.libelle)}</Text>
                <Text style={st.valeur}>{t(l.valeur)}</Text>
              </View>
            ))}
            {s.note && <Text style={st.note}>{t(s.note)}</Text>}
          </View>
        ))}

        <View style={st.section} wrap={false}>
          <Text style={st.h2}>Pièces à préparer</Text>
          {d.pieces.map((p) => (
            <View key={p} style={st.puce}>
              <Text>–  </Text>
              <Text>{t(p)}</Text>
            </View>
          ))}
        </View>

        <View style={st.pied} wrap={false}>
          <Text style={{ fontFamily: "Helvetica-Bold" }}>{t(d.mention)}</Text>
          {d.sources.map((s) => (
            <Text key={s}>{t(s)}</Text>
          ))}
          <Text>Retrouver et modifier cette simulation :</Text>
          <Link src={d.lien} style={st.lien}>
            {d.lien}
          </Link>
        </View>
      </Page>
    </Document>
  );
}

/** Fabrique le PDF et le propose au téléchargement. */
export async function telechargerDossier(d: Dossier): Promise<void> {
  const blob = await pdf(<DossierPdf d={d} />).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "seuil-dossier-banque.pdf";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
