"use client";

import { useSyncExternalStore } from "react";
import { type Habillage, parseHabillage, storeHabillage } from "./habillage";

const changeEvent = "cv:habillage";

/** Applique un Habillage choisi par le visiteur : il est mémorisé et prévient les composants abonnés. */
export function chooseHabillage(habillage: Habillage) {
  document.documentElement.dataset.habillage = habillage;
  storeHabillage(habillage);
  window.dispatchEvent(new Event(changeEvent));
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
