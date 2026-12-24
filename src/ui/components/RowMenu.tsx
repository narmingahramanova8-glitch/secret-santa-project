import { useEffect, useRef, useState, type KeyboardEvent } from "react";

export interface RowMenuItem {
  label: string;
  tone?: "default" | "danger";
  onSelect: () => void;
}

interface Props {
  /** Names the button and the menu for screen readers, for example "Options for Ana". */
  label: string;
  items: RowMenuItem[];
  disabled?: boolean;
}

/** The three-dot menu of a list row (ARIA menu button: arrows move, Escape closes, focus returns). */
export function RowMenu({ label, items, disabled }: Props) {
  // How it was opened: from the keyboard the first item takes focus, from a tap only the menu does.
  const [open, setOpen] = useState<false | "pointer" | "keyboard">(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const el = menu.current;
    el?.scrollIntoView({ block: "nearest" });
    (open === "keyboard" ? el?.querySelector("button") : el)?.focus({ preventScroll: true });
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Tab") return setOpen(false);
    if (e.key === "Escape") return close();
    const buttons = [...(menu.current?.querySelectorAll("button") ?? [])];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const to = {
      ArrowDown: (at + 1) % buttons.length,
      ArrowUp: at <= 0 ? buttons.length - 1 : at - 1,
      Home: 0,
      End: buttons.length - 1,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    buttons[to]?.focus();
  };

  return (
    <div ref={root} className="relative shrink-0">
      <button
        ref={trigger}
        type="button"
        className="btn-kebab"
        disabled={disabled}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open !== false}
        onClick={(e) => setOpen(open ? false : e.detail === 0 ? "keyboard" : "pointer")}
      >
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
          <circle cx="10" cy="4" r="1.75" />
          <circle cx="10" cy="10" r="1.75" />
          <circle cx="10" cy="16" r="1.75" />
        </svg>
      </button>
      {open && (
        <div ref={menu} role="menu" aria-label={label} tabIndex={-1} className="menu" onKeyDown={onKeyDown}>
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="menu-item"
              data-tone={item.tone}
              onClick={() => {
                close(); // first, so a dialog opened by the item gives focus back to the button
                item.onSelect();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
