"use client";

import {
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Option } from "./listbox-option";
import { bottomBar, saveBarSlot } from "./save-bar";

/** The tallest the suggestions get, in pixels (`max-h-80`), and their gap to the field. */
const listHeight = 320;
const listGap = 4;

/** Where the suggestions open: below the field, or above it when the room is there. */
type Placement = { up: boolean; maxHeight: number };

/** The bottom of the screen, above the bars stuck to it (save bar, tab bar). */
function visibleBottom(): number {
  const bars = document.querySelectorAll(`[${saveBarSlot}], [${bottomBar}]`);
  return Math.min(
    window.innerHeight,
    ...[...bars]
      .map((bar) => bar.getBoundingClientRect())
      .filter((bar) => bar.height > 0)
      .map((bar) => bar.top),
  );
}

/**
 * Below the field unless the room there is short and there is more above. A field a
 * bar has come to cover (the save bar, after the first change) scrolls back into sight.
 */
function placementOf(field: HTMLElement): Placement {
  const bottom = visibleBottom();
  if (field.getBoundingClientRect().bottom > bottom) {
    field.style.scrollMarginBottom = `${window.innerHeight - bottom + listGap * 2}px`;
    field.scrollIntoView({ block: "nearest" });
  }
  const rect = field.getBoundingClientRect();
  const below = bottom - rect.bottom - listGap * 2;
  const above = rect.top - listGap * 2;
  const up = below < listHeight && above > below;
  return {
    up,
    maxHeight: Math.min(listHeight, Math.max(up ? above : below, 0)),
  };
}

/** A suggestion, under the heading of its group. */
export type ComboboxGroup = {
  id: string;
  label: string;
  options: { key: string; label: ReactNode }[];
};

/**
 * A search with suggestions (ARIA 1.2 combobox): the focus stays in the field
 * (`aria-activedescendant`), the arrows move, Entrée chooses and never sends the form,
 * Échap closes. The list stays open after a choice, to choose several in a row, and
 * opens above the field when the room is there. The caller filters the suggestions.
 */
export function Combobox({
  label,
  placeholder,
  query,
  onQueryChange,
  groups,
  extra,
  onChoose,
  describedBy,
  autoFocus = false,
}: {
  label: string;
  placeholder: string;
  query: string;
  onQueryChange: (query: string) => void;
  groups: ComboboxGroup[];
  /** A last option of its own, outside the groups: « Créer la Compétence … ». */
  extra?: { label: ReactNode; onChoose: () => void };
  onChoose: (key: string) => void;
  describedBy?: string;
  /** Takes the focus once shown (back from a panel that replaced it). */
  autoFocus?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [placement, setPlacement] = useState<Placement>({
    up: false,
    maxHeight: listHeight,
  });
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const listId = `${id}-suggestions`;

  const options = [
    ...groups.flatMap((group) =>
      group.options.map((option) => ({ ...option, group: group.id })),
    ),
    ...(extra ? [{ key: "", label: extra.label, group: "" }] : []),
  ];
  const expanded = open && options.length > 0;

  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [autoFocus]);

  // The option reached with the arrows stays in sight in the scrolling list.
  useEffect(() => {
    document
      .getElementById(`${id}-option-${active}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [id, active]);

  // Measured while open, again when the screen scrolls or resizes, or when a bar
  // appears at the bottom (the save bar, after the first change).
  useLayoutEffect(() => {
    const field = input.current;
    if (!expanded || !field) return;
    const place = () => setPlacement(placementOf(field));
    place();
    const bars = new ResizeObserver(place);
    for (const bar of document.querySelectorAll(
      `[${saveBarSlot}], [${bottomBar}]`,
    )) {
      bars.observe(bar);
    }
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, { capture: true, passive: true });
    return () => {
      bars.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, { capture: true });
    };
  }, [expanded]);

  // Stays open after a choice, to choose several in a row.
  const choose = (index: number) => {
    const option = options[index];
    if (!option) return;
    setActive(0);
    if (extra && index === options.length - 1) extra.onChoose();
    else onChoose(option.key);
    input.current?.focus();
  };

  return (
    <div className="space-y-1">
      <label htmlFor={`${id}-search`} className="block font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          ref={input}
          id={`${id}-search`}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-activedescendant={
            expanded ? `${id}-option-${active}` : undefined
          }
          aria-describedby={describedBy}
          placeholder={placeholder}
          value={query}
          onChange={(event) => {
            onQueryChange(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
              if (options.length === 0) return;
              const step = event.key === "ArrowDown" ? 1 : -1;
              setActive((active + step + options.length) % options.length);
            } else if (event.key === "Enter") {
              // Never submits the form from here.
              event.preventDefault();
              if (expanded) choose(active);
            } else if (event.key === "Escape" && expanded) {
              event.preventDefault();
              setOpen(false);
            }
          }}
          className="block min-h-11 w-full rounded-lg bg-surface px-3 py-2 text-ink shadow-[0_0_0_1px_var(--line)]"
        />
        <div
          id={listId}
          role="listbox"
          aria-label="Suggestions"
          hidden={!expanded}
          style={{ maxHeight: placement.maxHeight }}
          className={`absolute inset-x-0 z-10 overflow-y-auto ${placement.up ? "bottom-full mb-1" : "top-full mt-1"} rounded-lg bg-surface p-0 shadow-[0_0_0_1px_var(--line),0_8px_24px_rgba(11,27,51,0.12)]`}
        >
          {groups.map((group) => {
            const inGroup = options.flatMap((option, index) =>
              option.group === group.id ? [{ option, index }] : [],
            );
            return inGroup.length === 0 ? null : (
              // biome-ignore lint/a11y/useSemanticElements: a group of options in a listbox, not a form fieldset.
              <div key={group.id} role="group" aria-label={group.label}>
                <div
                  aria-hidden="true"
                  className="sticky top-0 bg-surface px-3 pt-2 pb-1 text-xs font-semibold tracking-wide text-muted uppercase"
                >
                  {group.label}
                </div>
                {inGroup.map(({ option, index }) => (
                  <Option
                    key={option.key}
                    id={`${id}-option-${index}`}
                    active={index === active}
                    onChoose={() => choose(index)}
                    onHover={() => setActive(index)}
                  >
                    {option.label}
                  </Option>
                ))}
              </div>
            );
          })}
          {extra ? (
            <Option
              id={`${id}-option-${options.length - 1}`}
              active={active === options.length - 1}
              onChoose={() => choose(options.length - 1)}
              onHover={() => setActive(options.length - 1)}
            >
              {extra.label}
            </Option>
          ) : null}
        </div>
      </div>
    </div>
  );
}
