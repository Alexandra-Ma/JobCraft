import { describe, expect, it } from "vitest";
import { GET as getContact } from "@/app/api/v1/contact/route";
import { GET as listEducation } from "@/app/api/v1/education/route";
import { assertConformsToSpec } from "./conformance";
import { apiRequest } from "./request";

describe("GET /api/v1/education", () => {
  it("renvoie les diplômes, du plus récent au plus ancien", async () => {
    const response = listEducation(apiRequest("/education"));

    expect(response.status).toBe(200);
    const body = await response.json();
    assertConformsToSpec("/education", 200, "application/json", body);
    expect(body).toEqual({
      meta: { lang: "fr", count: 2 },
      data: [
        {
          id: "titre-pro-developpeur-web",
          title: "Titre professionnel Développeur web et mobile",
          school: {
            name: "L'IDEM",
            location: "Le Soler",
            logo: {
              url: "/images/education/idem.png",
              alt: "Logo de L'IDEM",
            },
          },
          year: 2022,
        },
        {
          id: "master-droit-europeen",
          title: "Master de droit européen, international et comparé",
          school: {
            name: "Université Toulouse Capitole",
            location: "Toulouse",
            logo: {
              url: "/images/education/ut1.png",
              alt: "Logo de l'Université Toulouse Capitole",
            },
          },
          year: 2013,
        },
      ],
    });
  });

  it("traduit les intitulés", async () => {
    const body = await listEducation(apiRequest("/education?lang=en")).json();

    expect(body.data[1].title).toBe(
      "Master's degree in European, international and comparative law",
    );
  });
});

describe("GET /api/v1/contact", () => {
  it("renvoie l'adresse e-mail professionnelle et les liens", async () => {
    const response = getContact(apiRequest("/contact"));

    expect(response.status).toBe(200);
    const body = await response.json();
    assertConformsToSpec("/contact", 200, "application/json", body);
    expect(body.email).toBe("alexandra@mv-dev.fr");
    expect(body.links.map((link: { id: string }) => link.id)).toEqual([
      "gitlab",
      "github",
      "linkedin",
    ]);
  });

  it("se sert aussi en YAML", async () => {
    const response = getContact(
      apiRequest("/contact", { Accept: "application/yaml" }),
    );

    expect(await response.text()).toContain("email: alexandra@mv-dev.fr");
  });
});
