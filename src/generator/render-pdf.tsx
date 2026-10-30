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
import { cvColors, cvLayout, detailsLine } from "./cv-layout";
import type { CvPhoto } from "./cv-photo";

// No hyphenation: a word cut at the end of a line (« tech-niques ») is a keyword an ATS
// no longer finds. A line breaks between words only.
Font.registerHyphenationCallback((word) => [word]);

// One standard font (Helvetica, Arial's twin), three sizes: 16 pt for the name, 14 pt
// for the headings, 11 pt for the rest; margins of 1.9 cm (`docs/regles-ats.md`). The
// look follows the Portfolio's printed CV: a pale blue banner, blue headings.
const styles = StyleSheet.create({
  page: {
    padding: 54,
    fontFamily: "Helvetica",
    fontSize: 11,
    lineHeight: 1.35,
    color: cvColors.text,
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    padding: 18,
    borderRadius: 12,
    backgroundColor: cvColors.banner,
  },
  photo: { width: 72, height: 72 },
  identity: { flex: 1 },
  name: {
    fontFamily: "Helvetica-Bold",
    fontSize: 16,
    lineHeight: 1.2,
    marginBottom: 3,
    color: cvColors.name,
  },
  title: { fontFamily: "Helvetica-Bold", marginBottom: 4 },
  contact: { color: cvColors.muted },
  heading: {
    fontFamily: "Helvetica-Bold",
    fontSize: 14,
    marginTop: 16,
    marginBottom: 4,
    paddingBottom: 3,
    borderBottomWidth: 1,
    borderBottomColor: cvColors.line,
    color: cvColors.accent,
    textTransform: "uppercase",
  },
  entry: { marginTop: 6 },
  entryTitle: { fontFamily: "Helvetica-Bold" },
  details: { fontFamily: "Helvetica-Oblique", color: cvColors.muted },
  organization: { color: cvColors.accent },
  bullet: { flexDirection: "row", marginTop: 2 },
  bulletMark: { width: 12, color: cvColors.accent },
  bulletText: { flex: 1 },
});

/**
 * The CV as a PDF, by code (the LLM never makes the file): one column under the
 * banner, real text in reading order, no table, image or text box, the photo only if
 * asked for, beside the name. Deterministic for a given CV.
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
        <View style={styles.banner}>
          {layout.photo && photo ? (
            <Image style={styles.photo} src={photo} />
          ) : null}
          <View style={styles.identity}>
            <Text style={styles.name}>{layout.name}</Text>
            <Text style={styles.title}>{layout.title}</Text>
            {layout.contacts.map((contact) => (
              <Text key={contact} style={styles.contact}>
                {contact}
              </Text>
            ))}
          </View>
        </View>
        {layout.sections.map((section) => (
          <View key={section.heading}>
            <Text style={styles.heading} minPresenceAhead={40}>
              {section.heading}
            </Text>
            {section.text ? <Text>{section.text}</Text> : null}
            {section.entries?.map((entry) => (
              <View
                key={`${entry.title} ${detailsLine(entry)}`}
                style={styles.entry}
              >
                <View wrap={false}>
                  <Text style={styles.entryTitle}>{entry.title}</Text>
                  <Text style={styles.details}>
                    <Text style={styles.organization}>
                      {entry.organization}
                    </Text>
                    {`, ${entry.details}`}
                  </Text>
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
