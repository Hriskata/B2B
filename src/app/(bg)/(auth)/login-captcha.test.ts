import { describe, expect, it } from "vitest";
import { getDb, tables } from "@/db";
import { loginAdmin } from "@/lib/auth/admin";
import { loginCustomer } from "@/lib/auth/customer";
import { initialFormState } from "@/lib/form-state";
import { redirectedTo } from "@/test/next-mocks";
import { createAdmin, createUser, fd, PASSWORD } from "@/test/factories";
import { adminLoginAction } from "../admin/actions";
import { loginAction } from "./login/actions";

const describeDb = describe.skipIf(!process.env.TEST_DATABASE_URL);

async function attempt(action: typeof loginAction, email: string, password: string, captcha?: string) {
  let state: Awaited<ReturnType<typeof loginAction>> | undefined;
  const to = await redirectedTo(async () => {
    state = await action(
      initialFormState,
      fd({ email, password, ...(captcha ? { "cf-turnstile-response": captcha } : {}) }),
    );
  });
  return { to, state };
}

describeDb.each([
  ["customer", loginAction],
  ["admin", adminLoginAction],
])("captcha on %s sign-in", (kind, action) => {
  const make = async () => {
    const email = `${kind}-login@firma.bg`;
    if (kind === "admin") await createAdmin({ email });
    else await createUser({ email });
    return email;
  };

  it("is asked only after three failures, then required", async () => {
    const email = await make();
    const flags = [];
    for (let i = 0; i < 3; i++) {
      flags.push((await attempt(action, email, "Wrong1pass")).state?.needsCaptcha);
    }
    expect(flags).toEqual([false, false, true]);

    // The right password alone, or with a bad token, is not enough.
    for (const token of [undefined, "bad"]) {
      const blocked = await attempt(action, email, PASSWORD, token);
      expect(blocked.to).toBeNull();
      expect(blocked.state?.needsCaptcha).toBe(true);
    }
    expect((await attempt(action, email, PASSWORD, "ok")).to).not.toBeNull();
  });

  it("behaves the same for an address with no account", async () => {
    const flags = [];
    for (let i = 0; i < 3; i++) {
      flags.push((await attempt(action, "nobody@firma.bg", "Wrong1pass")).state?.needsCaptcha);
    }
    expect(flags).toEqual([false, false, true]);
  });
});

describeDb("sign-in attempts sent at the same moment", () => {
  it.each([
    ["customer", async (email: string) => (await loginCustomer(email, "Wrong1pass", "203.0.113.7")) as string],
    ["admin", async (email: string) => (await loginAdmin(email, "Wrong1pass", "203.0.113.7")).status as string],
  ])("checks at most five passwords of one %s address", async (kind, login) => {
    const email = `${kind}-burst@firma.bg`;
    if (kind === "admin") await createAdmin({ email });
    else await createUser({ email });

    const results = await Promise.all(Array.from({ length: 20 }, () => login(email)));

    expect(results.filter((r) => r === "invalid")).toHaveLength(5);
    expect(results.filter((r) => r === "rate_limited")).toHaveLength(15);
  });

  it("does not use up the IP allowance with successful sign-ins", async () => {
    await createUser({ email: "good@firma.bg" });

    await loginCustomer("good@firma.bg", PASSWORD, "203.0.113.8");

    const rows = await getDb().select().from(tables.rateLimits);
    expect(rows.find((r) => r.key === "login:ip:203.0.113.8")?.count).toBe(0);
  });
});
