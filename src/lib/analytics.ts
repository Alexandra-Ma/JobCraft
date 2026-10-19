type Umami = { track: (event: string, data?: Record<string, string>) => void };

declare global {
  interface Window {
    umami?: Umami;
  }
}

/** Événement de mesure d'audience (Umami, sans cookie) ; sans effet si le script n'est pas chargé. */
export function track(event: string, data?: Record<string, string>) {
  try {
    window.umami?.track(event, data);
  } catch {
    // La mesure d'audience ne doit jamais casser l'interface.
  }
}
