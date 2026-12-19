/**
 * The two texts of a Candidature: its Lettre de motivation, its Message
 * d'accompagnement. On their own, without the store: the Backoffice's screens name them.
 */
export const coverTextKinds = ["letter", "message"] as const;

export type CoverTextKind = (typeof coverTextKinds)[number];
