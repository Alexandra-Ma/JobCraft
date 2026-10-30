import {
  Document,
  Font,
  Image,
  Page,
  renderToBuffer,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import type { GeneratedCv } from "./cv";
import { cvLayout } from "./cv-layout";
import type { CvPhoto } from "./cv-photo";

// No hyphenation: a word cut at the end of a line (« tech-niques ») is a keyword an ATS
// no longer finds. A line breaks between words only.
Font.registerHyphenationCallback((word) => [word]);

// One standard font (Helvetica, Arial's twin), three sizes: 16 pt for the name, 14 pt
// for the headings, 11 pt for the rest; margins of 1.9 cm (`docs/regles-ats.md`).
const styles = StyleSheet.create({
  page: {
    padding: 54,
    fontFamily: "Helvetica",
    fontSize: 11,
    lineHeight: 1.35,
    color: "#111111",
  },
  photo: { width: 72, marginBottom: 8 },
  name: { fontFamily: "Helvetica-Bold", fontSize: 16 },
  title: { fontFamily: "Helvetica-Bold", marginBottom: 4 },
  heading: { fontFamily: "Helvetica-Bold", fontSize: 14, marginTop: 14 },
  entry: { marginTop: 6 },
  entryTitle: { fontFamily: "Helvetica-Bold" },
  details: { fontFamily: "Helvetica-Oblique" },
  bullet: { flexDirection: "row", marginTop: 2 },
  bulletMark: { width: 12 },
  bulletText: { flex: 1 },
});

/**
 * The CV as a PDF, by code (the LLM never makes the file): one column, real text in
 * reading order, no table, image or text box, the photo only if asked for, in the
 * body. Deterministic for a given CV.
 */
export function renderPdf(cv: GeneratedCv, photo?: CvPhoto): Promise<Buffer> {
  const layout = cvLayout(cv);
  return renderToBuffer(
    <Document
      title={`${layout.name} – CV`}
      author={layout.name}
      language="fr"
      creator="CV-API"
      producer="CV-API"
    >
      <Page size="A4" style={styles.page}>
        {layout.photo && photo ? (
          <Image style={styles.photo} src={photo} />
        ) : null}
        <Text style={styles.name}>{layout.name}</Text>
        <Text style={styles.title}>{layout.title}</Text>
        {layout.contacts.map((contact) => (
          <Text key={contact}>{contact}</Text>
        ))}
        {layout.sections.map((section) => (
          <View key={section.heading}>
            <Text style={styles.heading} minPresenceAhead={40}>
              {section.heading}
            </Text>
            {section.text ? <Text>{section.text}</Text> : null}
            {section.entries?.map((entry) => (
              <View
                key={`${entry.title} ${entry.details}`}
                style={styles.entry}
              >
                <View wrap={false}>
                  <Text style={styles.entryTitle}>{entry.title}</Text>
                  <Text style={styles.details}>{entry.details}</Text>
                </View>
                {entry.bullets.map((bullet, index) => (
                  <View
                    // biome-ignore lint/suspicious/noArrayIndexKey: two bullets may share a text; the order is the identity.
                    key={index}
                    style={styles.bullet}
                    wrap={false}
                  >
                    <Text style={styles.bulletMark}>•</Text>
                    <Text style={styles.bulletText}>{bullet.text}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        ))}
      </Page>
    </Document>,
  );
}
