import type { AdminSettableStatus, InquiryStatus } from "@/lib/inquiry-status";

// How a status and its button look. The design has one accent colour (D-26),
// so statuses differ by fill, border and icon, never by another hue.

const PATHS: Record<InquiryStatus | "reply", string> = {
  received: "M4 13h5l1.5 2.5h3L15 13h5M4 13l2.5-7h11L20 13v6H4z",
  confirmed: "M5 12.5 10 17l9-10",
  sent: "M21 4 3 11l6.5 2.5L12 20zM9.5 13.5 21 4",
  rejected: "M6 6l12 12M18 6 6 18",
  reply: "M3 6h18v12H3zM3.5 7l8.5 6.5L20.5 7",
};

export function StatusIcon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

// The badge at the top of a card: the newest ones shout, the closed ones do not.
export const STATUS_BADGE: Record<InquiryStatus, string> = {
  received: "border-transparent bg-ember-500 text-white shadow-glow-sm",
  confirmed: "border-ember-300 bg-ember-900 text-white",
  sent: "border-transparent bg-primary text-base",
  rejected: "border-dashed border-line-ember text-ember-300",
};

// The next normal step is filled; sending before confirming is tinted;
// rejecting is an outline, so it is visible but does not invite a tap.
export function statusButtonClass(current: InquiryStatus, next: AdminSettableStatus) {
  if (next === "rejected") return "btn-outline";
  const usual = current === "received" ? "confirmed" : "sent";
  return next === usual ? "btn-primary" : "btn-tonal";
}
