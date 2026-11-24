import { NobleCryptoPlugin, ScureBase32Plugin, TOTP, generateSecret } from "otplib";
import { and, eq } from "drizzle-orm";
import { getDb, tables } from "@/db";
import { encryptSecret, generateRecoveryCode, hashRecoveryCode } from "@/lib/crypto";
import { hashPassword } from "@/lib/password";
import { cookieJar } from "./next-mocks";

export const PASSWORD = "Zdravej7x";

export function fd(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
}

export async function createUser(
  overrides: Partial<{
    email: string;
    password: string;
    status: "unverified" | "active" | "blocked" | "pending_review" | "rejected";
    country: string;
    companyNumber: string;
    fullName: string;
    companyName: string;
    needsReview: boolean;
  }> = {},
) {
  const db = getDb();
  const country = overrides.country ?? "BG";
  const companyNumber = overrides.companyNumber ?? "123456789";
  await db
    .insert(tables.companies)
    .values({ country, companyNumber, name: overrides.companyName ?? "Тест ЕООД" })
    .onConflictDoNothing();
  const company = (
    await db
      .select()
      .from(tables.companies)
      .where(
        and(
          eq(tables.companies.country, country),
          eq(tables.companies.companyNumber, companyNumber),
        ),
      )
  )[0];
  const email = overrides.email ?? "client@firma.bg";
  const status = overrides.status ?? "active";
  const [user] = await db
    .insert(tables.users)
    .values({
      companyId: company.id,
      email,
      fullName: overrides.fullName ?? "Иван Петров",
      // Like a registration: only a Bulgarian company can skip the review.
      needsReview: overrides.needsReview ?? country !== "BG",
      passwordHash: await hashPassword(overrides.password ?? PASSWORD),
      status,
      emailVerifiedAt: status === "unverified" ? null : new Date(),
    })
    .returning();
  return user;
}

const totp = new TOTP({ crypto: new NobleCryptoPlugin(), base32: new ScureBase32Plugin() });

export async function codeFor(secret: string, epoch?: number): Promise<string> {
  return totp.generate({ secret, ...(epoch === undefined ? {} : { epoch }) });
}

export async function createAdmin(
  overrides: Partial<{
    email: string;
    password: string;
    role: "viewer" | "editor";
    kind: "support" | "owner";
    status: "active" | "blocked";
    withTotp: boolean;
    passwordMustChange: boolean;
    isTest: boolean;
  }> = {},
) {
  const secret = generateSecret();
  const withTotp = overrides.withTotp ?? true;
  const recoveryCodes = Array.from({ length: 3 }, generateRecoveryCode);
  const [admin] = await getDb()
    .insert(tables.admins)
    .values({
      email: overrides.email ?? "admin@firma.bg",
      passwordHash: await hashPassword(overrides.password ?? PASSWORD),
      role: overrides.role ?? "editor",
      kind: overrides.kind ?? "support",
      status: overrides.status ?? "active",
      totpSecretEnc: withTotp ? encryptSecret(secret) : null,
      totpEnabledAt: withTotp ? new Date() : null,
      passwordMustChange: overrides.passwordMustChange ?? false,
      isTest: overrides.isTest ?? false,
    })
    .returning();
  if (withTotp) {
    await getDb()
      .insert(tables.adminRecoveryCodes)
      .values(recoveryCodes.map((c) => ({ adminId: admin.id, codeHash: hashRecoveryCode(c) })));
  }
  return { admin, secret, recoveryCodes };
}

// A different browser: no cookies. Returns the old jar so it can be restored.
export function switchBrowser(): Map<string, { value: string; options?: Record<string, unknown> }> {
  const saved = new Map(cookieJar);
  cookieJar.clear();
  return saved;
}

export function restoreBrowser(
  saved: Map<string, { value: string; options?: Record<string, unknown> }>,
) {
  cookieJar.clear();
  for (const [k, v] of saved) cookieJar.set(k, v);
}
