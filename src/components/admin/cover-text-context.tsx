"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useState,
} from "react";

export type PreviewTab = "cv" | "message";

type CoverTextView = {
  /** What the panel beside the Candidature shows. */
  tab: PreviewTab;
  showTab: (tab: PreviewTab) => void;
  /** The message as typed, saved or not: the preview follows the typing. */
  message: string | null;
  typeMessage: (text: string | null) => void;
};

const Context = createContext<CoverTextView>({
  tab: "cv",
  showTab: () => {},
  message: null,
  typeMessage: () => {},
});

/**
 * What the two columns of a Candidature share: the tab shown on the right, and the
 * message as it is being typed on the left.
 */
export function CoverTextView({ children }: { children: ReactNode }) {
  const [tab, showTab] = useState<PreviewTab>("cv");
  const [message, typeMessage] = useState<string | null>(null);
  const view = useMemo(
    () => ({ tab, showTab, message, typeMessage }),
    [tab, message],
  );
  return <Context value={view}>{children}</Context>;
}

export const useCoverTextView = () => useContext(Context);
