import { describe, expect, it } from "vitest";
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
