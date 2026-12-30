"use client";

// One status button with its confirmation panel. The panel opens under the
// button; if it would end below the screen (or behind the bottom menu on a
// phone), the page scrolls just enough to show it.
export function StatusConfirm({
  name,
  label,
  className,
  children,
}: {
  name: string;
  label: React.ReactNode;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <details
      name={name}
      className="sm:relative"
      onToggle={(e) => {
        if (e.currentTarget.open) e.currentTarget.querySelector("form")?.scrollIntoView({ block: "nearest" });
      }}
    >
      <summary className={`btn ${className} cursor-pointer list-none`}>{label}</summary>
      {children}
    </details>
  );
}
