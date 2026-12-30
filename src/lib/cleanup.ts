import { and, eq, isNotNull, lt, notExists, or, sql } from "drizzle-orm";
import { companyCheckCache, rateLimits, emailTokens, sessions, users } from "@/db/schema";
import type { Db } from "@/db/create";

// Removes rows that can no longer matter: expired sessions, rate-limit
// windows that have ended, and email tokens that were used or expired more
// than a week ago (kept briefly so a user who clicks a stale link is not
// confused by the cleanup), and company register answers older than a day
// (no longer used; they may hold a sole trader's name). A new sign-in email that was
// asked for and whose link is gone is cleared too. Nothing else is touched:
// customers, admins, products and the journal are never deleted here.
//
// No `server-only` import: the script scripts/cleanup.ts runs it with tsx.
// On a server the `cleanup` service in docker-compose.server.yml runs it daily.
export const TOKEN_GRACE = "7 days";

export type CleanupResult = {
  sessions: number;
  rateLimits: number;
  emailTokens: number;
  companyChecks: number;
  pendingEmails: number;
};

export async function cleanupExpired(db: Db): Promise<CleanupResult> {
  const grace = sql.raw(`interval '${TOKEN_GRACE}'`);
  const oldSessions = await db
    .delete(sessions)
    .where(lt(sessions.expiresAt, sql`now()`))
    .returning({ id: sessions.tokenHash });
  const oldWindows = await db
    .delete(rateLimits)
    .where(lt(rateLimits.resetAt, sql`now()`))
    .returning({ key: rateLimits.key });
  const oldTokens = await db
    .delete(emailTokens)
    .where(
      or(
        lt(emailTokens.expiresAt, sql`now() - ${grace}`),
        and(isNotNull(emailTokens.usedAt), lt(emailTokens.usedAt, sql`now() - ${grace}`)),
      ),
    )
    .returning({ id: emailTokens.tokenHash });
  // After the tokens: no change-email link left means it can never be confirmed.
  const staleEmails = await db
    .update(users)
    .set({ pendingEmail: null })
    .where(
      and(
        isNotNull(users.pendingEmail),
        notExists(
          db
            .select({ one: sql`1` })
            .from(emailTokens)
            .where(
              and(
                eq(emailTokens.subjectType, "user"),
                eq(emailTokens.subjectId, users.id),
                eq(emailTokens.purpose, "change_email"),
              ),
            ),
        ),
      ),
    )
    .returning({ id: users.id });
  // Longest reuse time of an answer: 24 hours (src/lib/company-check).
  const oldChecks = await db
    .delete(companyCheckCache)
    .where(lt(companyCheckCache.checkedAt, sql`now() - interval '24 hours'`))
    .returning({ eik: companyCheckCache.eik });
  return {
    sessions: oldSessions.length,
    rateLimits: oldWindows.length,
    emailTokens: oldTokens.length,
    companyChecks: oldChecks.length,
    pendingEmails: staleEmails.length,
  };
}
