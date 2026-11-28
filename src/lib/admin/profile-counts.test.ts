import { describe, expect, it } from "vitest";
import { getDb, tables } from "@/db";
import { createAdmin, createUser } from "@/test/factories";
import { parseMonth, profileCounts, registrationsInMonth } from "./accounts";

const describeDb = describe.skipIf(!process.env.TEST_DATABASE_URL);

describeDb("profile counters", () => {
  it("counts the profiles by status and by creation time", async () => {
    await createUser({ email: "a@firma.bg", companyNumber: "111111111", status: "active" });
    await createUser({ email: "b@firma.bg", companyNumber: "222222222", status: "unverified" });
    await createUser({ email: "c@firma.bg", companyNumber: "333333333", status: "pending_review" });
    await createUser({ email: "d@firma.bg", companyNumber: "444444444", status: "rejected" });
    await createUser({ email: "e@firma.bg", companyNumber: "555555555", status: "blocked" });
    const old = await createUser({ email: "old@firma.bg", companyNumber: "666666666", status: "active" });
    // One profile from two years ago: counted in the total only.
    await getDb()
      .update(tables.users)
      .set({ createdAt: new Date(Date.now() - 2 * 365 * 24 * 3600 * 1000) })
      .where((await import("drizzle-orm")).eq(tables.users.id, old.id));

    expect(await profileCounts()).toEqual({
      total: 6,
      active: 2,
      unverified: 1,
      pendingReview: 1,
      rejected: 1,
      blocked: 1,
      newThisMonth: 5,
      newThisYear: 5,
    });
  });

  it("counts the profiles of a chosen month (Sofia time) and refuses a bad month", async () => {
    const { eq } = await import("drizzle-orm");
    const a = await createUser({ email: "m1@firma.bg", companyNumber: "111111111", status: "active" });
    const b = await createUser({ email: "m2@firma.bg", companyNumber: "222222222", status: "unverified" });
    const c = await createUser({ email: "m3@firma.bg", companyNumber: "333333333", status: "active" });
    const set = (id: string, d: string) =>
      getDb().update(tables.users).set({ createdAt: new Date(d) }).where(eq(tables.users.id, id));
    await set(a.id, "2026-03-15T10:00:00+02:00");
    // 23:30 on 31 March in Sofia is March; 00:30 on 1 April in Sofia
    // (21:30 UTC on 31 March) is April, so the month follows Sofia time.
    await set(b.id, "2026-03-31T23:30:00+03:00");
    await set(c.id, "2026-04-01T00:30:00+03:00");

    expect(await registrationsInMonth(2026, 3)).toEqual({
      total: 2, active: 1, unverified: 1, pendingReview: 0, rejected: 0, blocked: 0,
    });
    expect((await registrationsInMonth(2026, 4)).total).toBe(1);
    expect((await registrationsInMonth(2026, 5)).total).toBe(0);
    expect(parseMonth("2026-03")).toEqual({ year: 2026, month: 3 });
    expect(parseMonth("2026-13")).toBeNull();
    expect(parseMonth("abc")).toBeNull();
    expect(parseMonth(undefined)).toBeNull();
  });

  it("is zero without profiles, and an admin account is not a profile", async () => {
    await createAdmin();
    expect(await profileCounts()).toEqual({
      total: 0,
      active: 0,
      unverified: 0,
      pendingReview: 0,
      rejected: 0,
      blocked: 0,
      newThisMonth: 0,
      newThisYear: 0,
    });
  });
});
