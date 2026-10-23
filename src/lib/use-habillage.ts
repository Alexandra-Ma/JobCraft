"use client";

import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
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

/** La transition en cours : une nouvelle, lancée pendant l'animation, interrompt la précédente. */
let latest: ViewTransition | null = null;

/** Ce que l'animation montre et qui attend une réponse de l'API : l'Aperçu, la bannière. */
const busySelector =
  '#apercu[aria-busy="true"], .vt-banniere[aria-busy="true"]';

/**
 * L'Aperçu et la bannière ont reçu leurs réponses, ou le délai est passé : l'animation peut
 * partir. Sinon le nouvel état serait capturé vide, puis grandirait sous les yeux du visiteur.
 */
function contentSettled(timeout: number): Promise<void> {
  return new Promise((resolve) => {
    if (!document.querySelector(busySelector)) {
      resolve();
      return;
    }
    const done = () => {
      observer.disconnect();
      clearTimeout(timer);
      resolve();
    };
    const observer = new MutationObserver(() => {
      if (!document.querySelector(busySelector)) done();
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["aria-busy"],
    });
    const timer = setTimeout(done, timeout);
  });
}

/**
 * Change d'Habillage avec l'animation « compilation » (View Transitions) : le sens est posé
 * sur <html> (`data-transition-habillage`), le CSS fait le reste. Sans l'API, un fondu ;
 * avec `prefers-reduced-motion`, aucun mouvement. Résolue une fois le nouvel Habillage rendu.
 */
function animate(habillage: Habillage): Promise<void> {
  const root = document.documentElement;
  // Le premier choix, sur l'écran d'accueil, s'anime aussi : aucun Habillage n'est encore posé.
  const posed = parseHabillage(root.dataset.habillage);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (posed === habillage || reduced) {
    apply(habillage);
    return Promise.resolve();
  }
  if (!document.startViewTransition) {
    apply(habillage);
    root.dataset.fonduHabillage = "";
    setTimeout(() => delete root.dataset.fonduHabillage, 200);
    return Promise.resolve();
  }
  root.dataset.transitionHabillage = `vers-${habillage}`;
  const transition = document.startViewTransition(async () => {
    flushSync(() => apply(habillage));
    await contentSettled(600);
  });
  latest = transition;
  transition.finished.finally(() => {
    if (latest !== transition) return;
    latest = null;
    delete root.dataset.transitionHabillage;
  });
  return transition.updateCallbackDone;
}

/**
 * Applique un Habillage choisi par le visiteur : il est mémorisé et prévient les composants
 * abonnés. Résolue une fois le nouvel Habillage rendu (après la mise à jour animée).
 */
export function chooseHabillage(habillage: Habillage): Promise<void> {
  storeHabillage(habillage);
  return animate(habillage);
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
