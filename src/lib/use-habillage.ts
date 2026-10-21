"use client";

import { useSyncExternalStore } from "react";
import {
  choiceSkippedKey,
  type Habillage,
  parseHabillage,
  storeHabillage,
} from "./habillage";

const changeEvent = "cv:habillage";

function apply(habillage: Habillage) {
  document.documentElement.dataset.habillage = habillage;
  window.dispatchEvent(new Event(changeEvent));
}

/** Applique un Habillage choisi par le visiteur : il est mémorisé et prévient les composants abonnés. */
export function chooseHabillage(habillage: Habillage) {
  storeHabillage(habillage);
  apply(habillage);
}

/** « Passer » l'écran de choix : le Portfolio pour la session, sans rien mémoriser. */
export function skipHabillageChoice() {
  try {
    sessionStorage.setItem(choiceSkippedKey, "1");
  } catch {
    // Stockage indisponible : l'écran reviendra au prochain chargement.
  }
  apply("portfolio");
}

function subscribe(onChange: () => void) {
  window.addEventListener(changeEvent, onChange);
  return () => window.removeEventListener(changeEvent, onChange);
}

const current = () =>
  parseHabillage(document.documentElement.dataset.habillage);

/** L'Habillage posé sur <html> ; `null` côté serveur ou tant qu'aucun n'est choisi. */
export function useHabillage(): Habillage | null {
  return useSyncExternalStore(subscribe, current, () => null);
}
