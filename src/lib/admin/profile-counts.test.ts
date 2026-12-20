import { describe, expect, it } from "vitest";
import { getDb, tables } from "@/db";
import { createAdmin, createUser } from "@/test/factories";
import { parseYear, profileCounts, registrationsByMonth, registrationYears } from "./accounts";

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

  it("counts registrations by month of a year (Sofia time), by how they were confirmed", async () => {
    const { eq } = await import("drizzle-orm");
    const set = (id: string, v: Partial<typeof tables.users.$inferInsert>) =>
      getDb().update(tables.users).set(v).where(eq(tables.users.id, id));
    const auto = await createUser({ email: "m1@firma.bg", companyNumber: "111111111", status: "active" });
    const manual = await createUser({ email: "m2@firma.bg", companyNumber: "222222222", status: "active" });
    const rejected = await createUser({ email: "m3@firma.bg", companyNumber: "333333333", status: "rejected" });
    const waiting = await createUser({ email: "m4@firma.bg", companyNumber: "444444444", status: "pending_review" });
    const edge = await createUser({ email: "m5@firma.bg", companyNumber: "555555555", status: "active" });
    const other = await createUser({ email: "m6@firma.bg", companyNumber: "666666666", status: "active" });
    const verified = new Date("2026-03-01T00:00:00Z");
    await set(auto.id, { createdAt: new Date("2026-03-15T10:00:00+02:00"), needsReview: false, emailVerifiedAt: verified });
    await set(manual.id, { createdAt: new Date("2026-03-16T10:00:00+02:00"), needsReview: true, emailVerifiedAt: verified, approvedAt: verified });
    await set(rejected.id, { createdAt: new Date("2026-03-17T10:00:00+02:00"), needsReview: true, emailVerifiedAt: verified, rejectedAt: verified });
    await set(waiting.id, { createdAt: new Date("2026-03-18T10:00:00+02:00"), needsReview: true, emailVerifiedAt: verified });
    // 00:30 on 1 April in Sofia is 21:30 UTC on 31 March: April, not March.
    await set(edge.id, { createdAt: new Date("2026-04-01T00:30:00+03:00"), needsReview: false, emailVerifiedAt: verified });
    await set(other.id, { createdAt: new Date("2025-03-15T10:00:00+02:00"), needsReview: false, emailVerifiedAt: verified });

    const months = await registrationsByMonth(2026);
    expect(months).toHaveLength(12);
    expect(months[2]).toEqual({ auto: 1, manual: 1, rejected: 1, total: 4 });
    expect(months[3]).toEqual({ auto: 1, manual: 0, rejected: 0, total: 1 });
    expect(months[4]).toEqual({ auto: 0, manual: 0, rejected: 0, total: 0 });
    expect((await registrationsByMonth(2025))[2].total).toBe(1);
    expect(await registrationYears()).toContain(2025);
    expect(parseYear("2026")).toBe(2026);
    expect(parseYear("26")).toBeNull();
    expect(parseYear("abcd")).toBeNull();
    expect(parseYear(undefined)).toBeNull();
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
