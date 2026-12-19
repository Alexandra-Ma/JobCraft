"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import type { CoverTextKind } from "@/corpus/cover-text-kinds";

export type PreviewTab = "cv" | CoverTextKind;

type Typed = Record<CoverTextKind, string | null>;

type CoverTextView = {
  /** What the panel beside the Candidature shows. */
  tab: PreviewTab;
  /** The text the card « Lettre et message » works on: the last one chosen. */
  kind: CoverTextKind;
  /** Shows a tab; a letter or a message chosen on one side shows on the other. */
  showTab: (tab: PreviewTab) => void;
  /** The texts as typed, saved or not: the previews follow the typing. */
  typed: Typed;
  typeText: (kind: CoverTextKind, text: string | null) => void;
};

const Context = createContext<CoverTextView>({
  tab: "cv",
  kind: "letter",
  showTab: () => {},
  typed: { letter: null, message: null },
  typeText: () => {},
});

/**
 * What the two columns of a Candidature share: the tab shown on the right, the text
 * chosen on the left, and the letter and the message as they are being typed.
 */
export function CoverTextView({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<PreviewTab>("cv");
  const [kind, setKind] = useState<CoverTextKind>("letter");
  const [typed, setTyped] = useState<Typed>({ letter: null, message: null });
  const showTab = useCallback((next: PreviewTab) => {
    setTab(next);
    if (next !== "cv") setKind(next);
  }, []);
  const typeText = useCallback(
    (which: CoverTextKind, text: string | null) =>
      setTyped((current) =>
        current[which] === text ? current : { ...current, [which]: text },
      ),
    [],
  );
  const view = useMemo(
    () => ({ tab, kind, showTab, typed, typeText }),
    [tab, kind, showTab, typed, typeText],
  );
  return <Context value={view}>{children}</Context>;
}

export const useCoverTextView = () => useContext(Context);
