import {
  Document,
  Page,
  renderToBuffer,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import { cvColors } from "./cv-layout";
import type { LetterHead } from "./letter-layout";
import { paragraphsOf } from "./passages";
// Registers « no hyphenation », as for the CV.
import "./render-pdf";

// The look of the CV (`render-pdf.tsx`): Helvetica 11 pt, margins of 1.9 cm, the pale
// blue banner of the Profil. Then a letter as it is written in France
// (`docs/regles-lettre.md`, « Lettre de motivation : longueur et forme »).
const styles = StyleSheet.create({
  page: {
    padding: 54,
    fontFamily: "Helvetica",
    fontSize: 11,
    lineHeight: 1.4,
    color: cvColors.text,
  },
  banner: {
    padding: 18,
    borderRadius: 12,
    backgroundColor: cvColors.banner,
  },
  name: {
    fontFamily: "Helvetica-Bold",
    fontSize: 16,
    lineHeight: 1.2,
    marginBottom: 3,
    color: cvColors.name,
  },
  title: { fontFamily: "Helvetica-Bold", marginBottom: 4 },
  contact: { color: cvColors.muted },
  recipient: { marginTop: 28, textAlign: "right" },
  date: { marginTop: 6, textAlign: "right", color: cvColors.muted },
  object: { marginTop: 24, fontFamily: "Helvetica-Bold" },
  body: { marginTop: 18 },
  paragraph: { marginBottom: 10, textAlign: "left" },
});

/**
 * A Lettre de motivation as a PDF, by code (the LLM never makes the file): the banner
 * of the CV, who it goes to, the place and the date, the object, then the text as
 * saved. Deterministic for a given head and text.
 */
export function renderLetterPdf(
  head: LetterHead,
  text: string,
): Promise<Buffer> {
  return renderToBuffer(
    <Document
      title={`${head.name} – Lettre de motivation`}
      author={head.name}
      language="fr"
      creator="CV-API"
      producer="CV-API"
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.banner}>
          <Text style={styles.name}>{head.name}</Text>
          <Text style={styles.title}>{head.title}</Text>
          {head.contacts.map((contact) => (
            <Text key={contact} style={styles.contact}>
              {contact}
            </Text>
          ))}
        </View>
        {head.recipient ? (
          <Text style={styles.recipient}>{head.recipient}</Text>
        ) : null}
        <Text style={styles.date}>{head.placeAndDate}</Text>
        <Text style={styles.object}>Objet : {head.object}</Text>
        <View style={styles.body}>
          {paragraphsOf(text).map((paragraph, index) => (
            <Text
              // biome-ignore lint/suspicious/noArrayIndexKey: two paragraphs may share a text; the order is the identity.
              key={index}
              style={styles.paragraph}
            >
              {paragraph}
            </Text>
          ))}
        </View>
      </Page>
    </Document>,
  );
}
