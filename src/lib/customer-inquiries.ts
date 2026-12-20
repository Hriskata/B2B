import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getDb, tables } from "@/db";
import { isInquiryStatus, type InquiryStatus } from "./inquiry-status";

// What a customer may see of their own inquiries. Every query is limited to
// the signed-in user (userId) in SQL, so another customer's inquiry is simply
// "not found". Only the fields listed here leave the server: never the
// company flag, the register status or the admin decision on an inquiry of an
// inactive company (D-11, D-22: the customer learns nothing about that).

export type CustomerInquiryItem = {
  id: string;
  productName: string;
  quantity: number;
  polish: string | null;
  fibers: number | null;
  layout: string | null;
};

export type CustomerInquiry = {
  id: string;
  createdAt: Date;
  status: InquiryStatus;
  statusChangedAt: Date;
  contactName: string;
  phone: string;
  message: string | null;
  items: CustomerInquiryItem[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const COLUMNS = {
  id: tables.inquiries.id,
  createdAt: tables.inquiries.createdAt,
  status: tables.inquiries.status,
  statusChangedAt: tables.inquiries.statusChangedAt,
  contactName: tables.inquiries.contactName,
  phone: tables.inquiries.phone,
  message: tables.inquiries.message,
};

async function withItems(rows: (Omit<CustomerInquiry, "items" | "status"> & { status: string })[]) {
  if (rows.length === 0) return [];
  const items = await getDb()
    .select({
      id: tables.inquiryItems.id,
      inquiryId: tables.inquiryItems.inquiryId,
      productName: tables.inquiryItems.productName,
      quantity: tables.inquiryItems.quantity,
      polish: tables.inquiryItems.polish,
      fibers: tables.inquiryItems.fibers,
      layout: tables.inquiryItems.layout,
    })
    .from(tables.inquiryItems)
    .where(
      inArray(
        tables.inquiryItems.inquiryId,
        rows.map((r) => r.id),
      ),
    )
    .orderBy(tables.inquiryItems.productName, tables.inquiryItems.polish, tables.inquiryItems.fibers);
  const byInquiry = Map.groupBy(items, (i) => i.inquiryId);
  return rows.map(
    (r): CustomerInquiry => ({
      ...r,
      // The database check keeps the value known; "received" is the safe fallback.
      status: isInquiryStatus(r.status) ? r.status : "received",
      items: (byInquiry.get(r.id) ?? []).map((i) => ({
        id: i.id,
        productName: i.productName,
        quantity: i.quantity,
        polish: i.polish,
        fibers: i.fibers,
        layout: i.layout,
      })),
    }),
  );
}

export async function listOwnInquiries(userId: string, limit = 100): Promise<CustomerInquiry[]> {
  const rows = await getDb()
    .select(COLUMNS)
    .from(tables.inquiries)
    .where(eq(tables.inquiries.userId, userId))
    .orderBy(desc(tables.inquiries.createdAt))
    .limit(Math.min(Math.max(limit, 1), 200));
  return withItems(rows);
}

export async function getOwnInquiry(
  userId: string,
  inquiryId: string,
): Promise<(CustomerInquiry & { history: { status: InquiryStatus; at: Date }[] }) | null> {
  if (!UUID.test(inquiryId)) return null;
  const rows = await getDb()
    .select(COLUMNS)
    .from(tables.inquiries)
    .where(and(eq(tables.inquiries.id, inquiryId), eq(tables.inquiries.userId, userId)));
  const [inquiry] = await withItems(rows);
  if (!inquiry) return null;
  const history = await getDb()
    .select({ status: tables.inquiryStatusHistory.status, at: tables.inquiryStatusHistory.createdAt })
    .from(tables.inquiryStatusHistory)
    .where(eq(tables.inquiryStatusHistory.inquiryId, inquiry.id))
    .orderBy(asc(tables.inquiryStatusHistory.createdAt));
  return {
    ...inquiry,
    history: history.flatMap((h) => (isInquiryStatus(h.status) ? [{ status: h.status, at: h.at }] : [])),
  };
}
