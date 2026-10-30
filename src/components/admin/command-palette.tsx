"use client";

import { Search } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import {
  type PaletteGroup,
  type PaletteItem,
  searchPalette,
} from "@/admin/palette-items";
import { Option } from "./listbox-option";
import { navigate } from "./unsaved-changes";

const openEvent = "cv-admin-open-palette";

/** Opens the ⌘K palette (from the sidebar or the tab bar). */
export function openPalette() {
  window.dispatchEvent(new Event(openEvent));
}

const groupLabels: Record<PaletteGroup, string> = {
  corpus: "Corpus",
  cvs: "CV",
  sections: "Sections",
  actions: "Actions",
};

/** ⌘K on Apple devices, Ctrl+K elsewhere (and before hydration). */
export function useOpenShortcut() {
  const [shortcut, setShortcut] = useState("Ctrl+K");
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setShortcut("⌘K");
  }, []);
  return shortcut;
}

/**
 * La palette du Backoffice : aller à une section, ouvrir un élément du Corpus par son nom,
 * créer un élément. ⌘K / Ctrl+K l'ouvre de partout ; au clavier, les flèches choisissent,
 * Entrée ouvre, Échap ferme et rend le focus là où il était.
 */
export function CommandPalette({ items }: { items: PaletteItem[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // Where the focus goes back when the palette closes.
  const opener = useRef<Element | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const id = useId();
  const listId = `${id}-results`;
  const results = searchPalette(items, query);

  useEffect(() => {
    const show = () => {
      opener.current = document.activeElement;
      setQuery("");
      setActive(0);
      setOpen(true);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        show();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(openEvent, show);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(openEvent, show);
    };
  }, []);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      input.current?.focus();
    } else if (!open && element.open) {
      element.close();
      if (opener.current instanceof HTMLElement) opener.current.focus();
    }
  }, [open]);

  // The option reached with the arrows stays in sight in the scrolling list.
  useEffect(() => {
    document
      .getElementById(`${id}-option-${active}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [id, active]);

  const go = (index: number) => {
    const item = results[index];
    if (!item) return;
    // Back to where it was opened from: the next page takes the focus from there.
    opener.current = null;
    setOpen(false);
    navigate(item.href);
  };

  const groups = (["corpus", "cvs", "sections", "actions"] as const)
    .map((group) => ({
      group,
      entries: results.flatMap((item, index) =>
        item.group === group ? [{ item, index }] : [],
      ),
    }))
    .filter((group) => group.entries.length > 0);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the backdrop click has Échap as its keyboard twin.
    <dialog
      ref={dialog}
      aria-label="Palette de commandes"
      onCancel={(event) => {
        // Échap: closed by React state, so the focus goes back where it was.
        event.preventDefault();
        setOpen(false);
      }}
      onClick={(event) => {
        // A click on the backdrop closes the palette.
        if (event.target === dialog.current) setOpen(false);
      }}
      className="mx-auto mt-[10vh] w-[calc(100%-2rem)] max-w-xl overflow-hidden rounded-2xl bg-surface p-0 text-sm text-body shadow-[0_0_0_1px_var(--line),0_24px_64px_rgba(11,27,51,0.28)] backdrop:bg-[rgba(11,27,51,0.45)]"
    >
      {/* The whole bar is the field: its focus shows as an accent line under it. */}
      <div className="flex items-center gap-3 border-b border-line-soft px-4 has-[input:focus-visible]:shadow-[inset_0_-2px_0_var(--accent)]">
        <Search aria-hidden="true" size={18} className="shrink-0 text-muted" />
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-label="Rechercher dans le Backoffice"
          aria-autocomplete="list"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-activedescendant={
            results.length > 0 ? `${id}-option-${active}` : undefined
          }
          autoComplete="off"
          placeholder="Rechercher une section, un élément, une action…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              if (results.length === 0) return;
              const step = event.key === "ArrowDown" ? 1 : -1;
              setActive((active + step + results.length) % results.length);
            } else if (event.key === "Enter") {
              event.preventDefault();
              go(active);
            }
          }}
          // The site's focus outline (unlayered CSS) would frame the field inside the bar.
          style={{ outline: "none" }}
          className="min-h-13 flex-1 bg-transparent text-base text-ink"
        />
      </div>
      <div
        id={listId}
        role="listbox"
        aria-label="Résultats"
        className="max-h-[min(26rem,60vh)] overflow-y-auto p-2"
      >
        {groups.map(({ group, entries }) => (
          // biome-ignore lint/a11y/useSemanticElements: a group of options in a listbox, not a form fieldset.
          <div key={group} role="group" aria-label={groupLabels[group]}>
            <div
              aria-hidden="true"
              className="px-2 pt-2 pb-1 text-xs font-semibold tracking-wide text-muted uppercase"
            >
              {groupLabels[group]}
            </div>
            {entries.map(({ item, index }) => (
              <Option
                key={item.href}
                id={`${id}-option-${index}`}
                active={index === active}
                onChoose={() => go(index)}
                onHover={() => setActive(index)}
                className="flex-wrap justify-between gap-x-3 rounded-lg"
              >
                <span className="font-medium text-ink">{item.label}</span>
                <span className="text-xs text-muted">{item.detail}</span>
              </Option>
            ))}
          </div>
        ))}
      </div>
      {results.length === 0 ? (
        <p className="px-4 pb-4 text-muted">Aucun résultat.</p>
      ) : null}
      <p className="hidden gap-4 border-t border-line-soft px-4 py-2 text-xs text-muted sm:flex">
        <span>↑↓ choisir</span>
        <span>Entrée ouvrir</span>
        <span>Échap fermer</span>
      </p>
    </dialog>
  );
}
