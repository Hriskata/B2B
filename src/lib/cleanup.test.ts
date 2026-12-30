import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb, tables } from "@/db";
import { createAdmin, createUser } from "@/test/factories";
import { cleanupExpired } from "./cleanup";

const describeDb = describe.skipIf(!process.env.TEST_DATABASE_URL);

const ago = (ms: number) => new Date(Date.now() - ms);
const DAY = 86_400_000;

describeDb("cleanupExpired", () => {
  it("removes only expired sessions, ended rate-limit windows and old tokens", async () => {
    const db = getDb();
    const { admin } = await createAdmin();
    const user = await createUser();
    await db.insert(tables.sessions).values([
      { tokenHash: "live", subjectType: "admin", subjectId: admin.id, stage: "full", expiresAt: new Date(Date.now() + DAY) },
      { tokenHash: "dead", subjectType: "admin", subjectId: admin.id, stage: "full", expiresAt: ago(1000) },
    ]);
    await db.insert(tables.rateLimits).values([
      { key: "live", count: 1, resetAt: new Date(Date.now() + DAY) },
      { key: "dead", count: 1, resetAt: ago(1000) },
    ]);
    const token = (tokenHash: string, expiresAt: Date, usedAt: Date | null) => ({
      tokenHash, purpose: "reset_password" as const, subjectType: "user" as const, subjectId: user.id, expiresAt, usedAt,
    });
    await db.insert(tables.emailTokens).values([
      token("valid", new Date(Date.now() + DAY), null),
      token("expired-today", ago(DAY), null), // within the grace period: kept
      token("expired-old", ago(10 * DAY), null),
      token("used-today", new Date(Date.now() + DAY), ago(1000)), // kept
      token("used-old", new Date(Date.now() + DAY), ago(10 * DAY)),
    ]);

    await db.insert(tables.companyCheckCache).values([
      { eik: "111111111", provider: "test", found: true, checkedAt: ago(1000) }, // kept
      { eik: "222222222", provider: "test", found: true, name: "ЕТ Иван", checkedAt: ago(2 * DAY) },
    ]);

    const result = await cleanupExpired(db);

    expect(result).toEqual({ sessions: 1, rateLimits: 1, emailTokens: 2, companyChecks: 1, pendingEmails: 0 });
    expect((await db.select().from(tables.companyCheckCache)).map((c) => c.eik)).toEqual(["111111111"]);
    expect((await db.select().from(tables.sessions)).map((s) => s.tokenHash)).toEqual(["live"]);
    expect((await db.select().from(tables.rateLimits)).map((r) => r.key)).toEqual(["live"]);
    expect((await db.select().from(tables.emailTokens)).map((t) => t.tokenHash).sort()).toEqual([
      "expired-today",
      "used-today",
      "valid",
    ]);
  });

  it("clears a new email only when its link is gone", async () => {
    const db = getDb();
    const waiting = await createUser({ email: "waiting@firma.bg" });
    const stale = await createUser({ email: "stale@firma.bg" });
    await db.update(tables.users).set({ pendingEmail: "new-a@firma.bg" }).where(eq(tables.users.id, waiting.id));
    await db.update(tables.users).set({ pendingEmail: "new-b@firma.bg" }).where(eq(tables.users.id, stale.id));
    await db.insert(tables.emailTokens).values({
      tokenHash: "t", purpose: "change_email", subjectType: "user", subjectId: waiting.id, expiresAt: new Date(Date.now() + DAY),
    });

    expect((await cleanupExpired(db)).pendingEmails).toBe(1);

    const pending = (await db.select().from(tables.users)).map((u) => u.pendingEmail).filter(Boolean);
    expect(pending).toEqual(["new-a@firma.bg"]);
  });

  it("never deletes accounts or the journal", async () => {
    const db = getDb();
    const { admin } = await createAdmin();
    await createUser();
    await db.insert(tables.auditLog).values({ actorAdminId: admin.id, actorEmail: admin.email, action: "x", targetType: "t" });

    await cleanupExpired(db);

    expect(await db.select().from(tables.admins)).toHaveLength(1);
    expect(await db.select().from(tables.users)).toHaveLength(1);
    expect(await db.select().from(tables.auditLog)).toHaveLength(1);
  });

  it("does nothing on an empty database", async () => {
    expect(await cleanupExpired(getDb())).toEqual({
      sessions: 0,
      rateLimits: 0,
      emailTokens: 0,
      companyChecks: 0,
      pendingEmails: 0,
    });
  });
});
