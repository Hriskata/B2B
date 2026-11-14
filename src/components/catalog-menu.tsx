"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

export type CatalogMenuLink = { href: string; label: string };

// "Products" in the header: a button that opens a list with all products
// first, then the product series. A disclosure (button + list of links), not
// an ARIA menu: Tab moves through the links as usual; arrow keys move too.
// It closes on Escape (focus back on the button), on a click outside, when a
// link is chosen and when the page changes.
export function CatalogMenu({
  label,
  listLabel,
  all,
  groups,
}: {
  label: string;
  listLabel: string;
  all: CatalogMenuLink;
  groups: CatalogMenuLink[];
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const pathname = usePathname();

  // A new page closes the list (also after the browser's back button).
  const [seenPath, setSeenPath] = useState(pathname);
  if (pathname !== seenPath) {
    setSeenPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Closes when focus leaves the whole menu (Tab past the last link).
  const onBlur = (e: React.FocusEvent) => {
    if (!root.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
  };

  // Up and down arrows move between the links; Down on the button opens the
  // list and goes to the first one.
  const links = () => Array.from(root.current?.querySelectorAll<HTMLAnchorElement>("[data-menu-link]") ?? []);
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = links();
    const at = items.indexOf(document.activeElement as HTMLAnchorElement);
    if (at === -1) {
      if (e.key !== "ArrowDown") return;
      e.preventDefault();
      setOpen(true);
      requestAnimationFrame(() => links()[0]?.focus());
      return;
    }
    e.preventDefault();
    const next = e.key === "ArrowDown" ? Math.min(at + 1, items.length - 1) : at - 1;
    if (next < 0) button.current?.focus();
    else items[next].focus();
  };

  const item = (link: CatalogMenuLink, strong = false) => (
    <li key={link.href}>
      <Link
        href={link.href}
        data-menu-link
        aria-current={pathname === link.href ? "page" : undefined}
        onClick={() => setOpen(false)}
        className={`catalog-menu-link ${strong ? "text-primary" : "text-secondary"}`}
      >
        {link.label}
      </Link>
    </li>
  );

  return (
    <div ref={root} className="sm:relative" onBlur={onBlur} onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="t-small inline-flex items-center gap-1"
      >
        {label}
        <svg
          aria-hidden
          viewBox="0 0 12 12"
          className={`h-3.5 w-3.5 shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
        >
          <path d="M3 4.75 6 7.75l3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div
        id={id}
        hidden={!open}
        // On a phone the list spans the header width (the <nav> is the
        // positioned parent); from 640 px it drops down under the button.
        className="panel absolute inset-x-4 top-full z-50 mt-1 p-2 sm:inset-x-auto sm:left-0 sm:mt-3 sm:w-72"
      >
        <ul className="flex flex-col">{item(all, true)}</ul>
        <ul aria-label={listLabel} className="mt-1 flex flex-col border-t border-line pt-1">
          {groups.map((g) => item(g))}
        </ul>
      </div>
    </div>
  );
}
