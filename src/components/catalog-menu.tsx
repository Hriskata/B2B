"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

export type CatalogMenuLink = { href: string; label: string };

// "Products" in the header: all products first, then the product series.
// Built on <details>/<summary>, so it opens and closes in the browser even
// before the JavaScript has loaded (or without it), like the admin menu.
// JavaScript adds: closing on Escape (focus back on "Products" when it was in
// the menu), on a click outside, when a link is chosen and when the page
// changes; up and down arrows move between the links.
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
  const root = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();

  const close = () => {
    if (root.current) root.current.open = false;
  };

  // A new page closes the list (also after the browser's back button). Not on
  // the first run: a list opened before the JavaScript loaded stays open.
  const shownPath = useRef(pathname);
  useEffect(() => {
    if (shownPath.current === pathname) return;
    shownPath.current = pathname;
    close();
  }, [pathname]);

  useEffect(() => {
    const onPointer = (e: PointerEvent) => {
      if (root.current?.open && !root.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      const el = root.current;
      if (e.key !== "Escape" || !el?.open) return;
      const inside = el.contains(document.activeElement);
      close();
      if (inside) el.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  // Tab past the last link closes the list. Only a move to another element
  // counts: a click on the list itself must not close it before the link's
  // click arrives (outside clicks are handled above).
  const onBlur = (e: React.FocusEvent) => {
    const next = e.relatedTarget as Node | null;
    if (next && !root.current?.contains(next)) close();
  };

  // Up and down arrows move between the links; Down on "Products" opens the
  // list and goes to the first one.
  const links = () => Array.from(root.current?.querySelectorAll<HTMLAnchorElement>("[data-menu-link]") ?? []);
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = links();
    const at = items.indexOf(document.activeElement as HTMLAnchorElement);
    if (at === -1) {
      if (e.key !== "ArrowDown" || !root.current) return;
      e.preventDefault();
      root.current.open = true;
      items[0]?.focus();
      return;
    }
    e.preventDefault();
    const next = e.key === "ArrowDown" ? Math.min(at + 1, items.length - 1) : at - 1;
    if (next < 0) root.current?.querySelector("summary")?.focus();
    else items[next].focus();
  };

  const item = (link: CatalogMenuLink, strong = false) => (
    <li key={link.href}>
      <Link
        href={link.href}
        data-menu-link
        aria-current={pathname === link.href ? "page" : undefined}
        onClick={close}
        className={strong ? "catalog-menu-link catalog-menu-link-strong" : "catalog-menu-link"}
      >
        {link.label}
      </Link>
    </li>
  );

  return (
    <details ref={root} className="catalog-menu sm:relative" onBlur={onBlur} onKeyDown={onKeyDown}>
      <summary className="catalog-menu-trigger t-small">
        {label}
        <svg aria-hidden viewBox="0 0 12 12" className="catalog-menu-chevron h-3.5 w-3.5 shrink-0">
          <path
            d="M3 4.75 6 7.75l3-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </summary>
      {/* On a phone the list spans the header width (the <nav> is the
          positioned parent); from 640 px it drops down under "Products". */}
      <div className="card card-sm absolute inset-x-4 top-full z-50 mt-1 p-2 sm:inset-x-auto sm:left-0 sm:mt-3 sm:w-72">
        <ul className="flex flex-col">{item(all, true)}</ul>
        <ul aria-label={listLabel} className="mt-1 flex flex-col border-t border-line pt-1">
          {groups.map((g) => item(g))}
        </ul>
      </div>
    </details>
  );
}
