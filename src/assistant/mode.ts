/*
 * Les deux modes de Gally et la recommandation entre eux, calculée sans rien télécharger.
 * Le visiteur choisit toujours : la recommandation ne fait que mettre une option en avant.
 */

export type Mode = "simple" | "complet";

/** Ce que le navigateur dit de la machine. */
export type Capabilities = {
  /** `null` : pas de WebGPU, ou aucun adaptateur. */
  adapter: {
    shaderF16: boolean;
    maxBufferSize: number;
    maxStorageBufferBindingSize: number;
  } | null;
  mobile: boolean;
  /** `navigator.deviceMemory` en Gio, `undefined` si le navigateur ne le dit pas. */
  deviceMemory?: number;
  saveData: boolean;
};

/**
 * Limites de l'adaptateur que web-llm demande d'abord (1 Gio chacune). En dessous,
 * il se replie sur les valeurs par défaut de WebGPU (256 et 128 Mio) : le modèle peut
 * encore se charger, mais la machine est modeste. Voir l'ADR 0002.
 */
export const minBufferSize = 1 << 30;
export const minStorageBufferBindingSize = 1 << 30;
const minDeviceMemory = 8;

/** Le mode recommandé : Complet seulement sur une machine qui le portera sans peine. */
export function recommendMode(capabilities: Capabilities): Mode {
  const { adapter, mobile, deviceMemory, saveData } = capabilities;
  if (!adapter || mobile || saveData) return "simple";
  if (deviceMemory !== undefined && deviceMemory < minDeviceMemory) {
    return "simple";
  }
  if (
    adapter.maxBufferSize < minBufferSize ||
    adapter.maxStorageBufferBindingSize < minStorageBufferBindingSize
  ) {
    return "simple";
  }
  return "complet";
}

/** Le modèle du Mode Complet : la variante f16 si l'adaptateur la permet (même poids, plus rapide). */
export function modelFor(adapter: NonNullable<Capabilities["adapter"]>) {
  return adapter.shaderF16
    ? "Qwen3-1.7B-q4f16_1-MLC"
    : "Qwen3-1.7B-q4f32_1-MLC";
}

type NavigatorWithHints = Navigator & {
  gpu?: {
    requestAdapter: () => Promise<{
      features: { has: (feature: string) => boolean };
      limits: { maxBufferSize: number; maxStorageBufferBindingSize: number };
    } | null>;
  };
  deviceMemory?: number;
  connection?: { saveData?: boolean };
  userAgentData?: { mobile?: boolean };
};

/** Lit les capacités de la machine ; aucune erreur ne remonte, au pire tout est absent. */
export async function readCapabilities(): Promise<Capabilities> {
  const nav = navigator as NavigatorWithHints;
  let adapter: Capabilities["adapter"] = null;
  try {
    const gpu = await nav.gpu?.requestAdapter();
    if (gpu) {
      adapter = {
        shaderF16: gpu.features.has("shader-f16"),
        maxBufferSize: gpu.limits.maxBufferSize,
        maxStorageBufferBindingSize: gpu.limits.maxStorageBufferBindingSize,
      };
    }
  } catch {
    adapter = null;
  }
  return {
    adapter,
    mobile:
      nav.userAgentData?.mobile ??
      /Android|iPhone|iPad|Mobile/i.test(nav.userAgent),
    deviceMemory: nav.deviceMemory,
    saveData: nav.connection?.saveData ?? false,
  };
}

const storageKey = "gally-mode";

/** Le mode choisi lors d'une visite précédente ; Simple si rien n'est mémorisé. */
export function readStoredMode(): Mode {
  try {
    return window.localStorage.getItem(storageKey) === "complet"
      ? "complet"
      : "simple";
  } catch {
    return "simple";
  }
}

export function storeMode(mode: Mode) {
  try {
    window.localStorage.setItem(storageKey, mode);
  } catch {
    // Sans stockage, le choix vaut pour cette visite seulement.
  }
}
