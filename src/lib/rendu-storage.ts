import { type Rendu, rendus } from "@/components/rendu-switch";

const key = "cv:rendu";

export function readStoredRendu(): Rendu | null {
  try {
    const stored = localStorage.getItem(key);
    return rendus.find((rendu) => rendu === stored) ?? null;
  } catch {
    return null;
  }
}

export function storeRendu(rendu: Rendu) {
  try {
    localStorage.setItem(key, rendu);
  } catch {
    // Stockage indisponible : le Rendu n'est simplement pas mémorisé.
  }
}
