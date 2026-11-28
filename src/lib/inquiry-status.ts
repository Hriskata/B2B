// The status of an inquiry as the customer sees it, and who may move it where
// (decided 28.11.2026). Plain module (no server-only), so tests and pages can
// use it.
//
//   received  - the inquiry was sent (set when it is created)
//   confirmed - an admin pressed "Потвърди": we are working on it (no email)
//   sent      - an admin pressed "Изпратена" (the customer gets an email)
//   rejected  - an admin pressed "Отхвърлена" (the customer gets an email)
//
// "sent" and "rejected" are final. The customer never sees the admin-only
// decision on an inquiry of an inactive company (`inquiries.decision`).

export const INQUIRY_STATUSES = ["received", "confirmed", "sent", "rejected"] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

// What an admin button may set.
export type AdminSettableStatus = "confirmed" | "sent" | "rejected";

const NEXT: Record<InquiryStatus, readonly AdminSettableStatus[]> = {
  received: ["confirmed", "sent", "rejected"],
  confirmed: ["sent", "rejected"],
  sent: [],
  rejected: [],
};

export function isInquiryStatus(value: unknown): value is InquiryStatus {
  return typeof value === "string" && (INQUIRY_STATUSES as readonly string[]).includes(value);
}

export function isAdminSettableStatus(value: unknown): value is AdminSettableStatus {
  return value === "confirmed" || value === "sent" || value === "rejected";
}

export function allowedNextStatuses(from: InquiryStatus): readonly AdminSettableStatus[] {
  return NEXT[from];
}

export function canMoveInquiry(from: InquiryStatus, to: AdminSettableStatus): boolean {
  return NEXT[from].includes(to);
}

// Only these two statuses send an email to the customer (decided 28.11.2026).
export function statusSendsMail(status: InquiryStatus): status is "sent" | "rejected" {
  return status === "sent" || status === "rejected";
}
