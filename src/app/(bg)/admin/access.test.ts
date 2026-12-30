import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { getDb, tables } from "@/db";
import { changeAdminAccess } from "@/lib/admin/admins";
import { getCurrentAdmin } from "@/lib/auth/current";
import { initialFormState } from "@/lib/form-state";
import { canManageAccess } from "@/lib/permissions";
import { codeFor, createAdmin, fd, PASSWORD } from "@/test/factories";
import { cookieJar, redirectedTo } from "@/test/next-mocks";
import { adminLoginAction, adminVerifyAction } from "./actions";
import { createAdminAction, deleteAdminAction, setAdminAccessAction, setAdminRoleAction } from "./manage-actions";

const describeDb = describe.skipIf(!process.env.TEST_DATABASE_URL);

async function loginAs(email: string, role: "viewer" | "editor", kind: "support" | "owner") {
  const made = await createAdmin({ email, role, kind });
  cookieJar.clear();
  await redirectedTo(() => adminLoginAction(initialFormState, fd({ email, password: PASSWORD })));
  await redirectedTo(async () => adminVerifyAction(initialFormState, fd({ code: await codeFor(made.secret) })));
  return made;
}

const row = async (id: string) => (await getDb().select().from(tables.admins).where(eq(tables.admins.id, id)))[0];
const audit = () => getDb().select().from(tables.auditLog);

describe("canManageAccess", () => {
  it("is for owners who may edit, nobody else", () => {
    expect(canManageAccess({ role: "editor", kind: "owner" })).toBe(true);
    expect(canManageAccess({ role: "viewer", kind: "owner" })).toBe(false);
    expect(canManageAccess({ role: "editor", kind: "support" })).toBe(false);
    expect(canManageAccess({ role: "viewer", kind: "support" })).toBe(false);
  });
});

describeDb("access page: who may change the rights of other admins", () => {
  it("the session knows the admin's type", async () => {
    await loginAs("owner@firma.bg", "editor", "owner");
    expect(await getCurrentAdmin("full")).toMatchObject({ kind: "owner", role: "editor" });
  });

  it("a support admin (even an editor) and a view-only owner change nothing", async () => {
    const { admin: target } = await createAdmin({ email: "target@firma.bg", role: "viewer" });

    for (const [role, kind] of [
      ["editor", "support"],
      ["viewer", "support"],
      ["viewer", "owner"],
    ] as const) {
      await loginAs(`${role}-${kind}@firma.bg`, role, kind);
      await setAdminRoleAction(fd({ adminId: target.id, role: "editor" }));
      await setAdminAccessAction(fd({ adminId: target.id, status: "blocked" }));
    }

    expect(await row(target.id)).toMatchObject({ role: "viewer", status: "active" });
    expect(await audit()).toHaveLength(0);
  });

  it("an owner who may edit sets the role of another admin; the journal keeps from and to", async () => {
    const { admin: viewer } = await createAdmin({ email: "viewer@firma.bg", role: "viewer" });
    const { admin: dev } = await createAdmin({ email: "dev@firma.bg", role: "editor" });
    const { admin: owner } = await loginAs("owner@firma.bg", "editor", "owner");

    await setAdminRoleAction(fd({ adminId: viewer.id, role: "editor" }));
    await setAdminRoleAction(fd({ adminId: dev.id, role: "viewer" }));
    // The same role again and a made-up role change nothing.
    await setAdminRoleAction(fd({ adminId: dev.id, role: "viewer" }));
    await setAdminRoleAction(fd({ adminId: dev.id, role: "root" }));

    expect((await row(viewer.id)).role).toBe("editor");
    expect((await row(dev.id)).role).toBe("viewer");
    const entries = await audit();
    expect(entries.map((e) => e.action)).toEqual(["admin.role_change", "admin.role_change"]);
    expect(entries[1]).toMatchObject({ actorAdminId: owner.id, targetId: dev.id });
    expect(entries[1].details).toMatchObject({ from: "editor", to: "viewer", targetEmail: "dev@firma.bg" });
  });

  it("a demoted admin loses the editing rights at once", async () => {
    const dev = await loginAs("dev@firma.bg", "editor", "support");
    const devJar = new Map(cookieJar);
    await loginAs("owner@firma.bg", "editor", "owner");
    await setAdminRoleAction(fd({ adminId: dev.admin.id, role: "viewer" }));

    cookieJar.clear();
    for (const [k, v] of devJar) cookieJar.set(k, v);
    expect(await getCurrentAdmin("full")).toMatchObject({ role: "viewer" });
  });

  it("stopping access ends the sessions and the login; restoring brings it back", async () => {
    const dev = await loginAs("dev@firma.bg", "editor", "support");
    const devJar = new Map(cookieJar);
    await loginAs("owner@firma.bg", "editor", "owner");

    await setAdminAccessAction(fd({ adminId: dev.admin.id, status: "blocked" }));
    expect((await row(dev.admin.id)).status).toBe("blocked");
    const left = await getDb().select().from(tables.sessions).where(eq(tables.sessions.subjectId, dev.admin.id));
    expect(left).toHaveLength(0);
    cookieJar.clear();
    for (const [k, v] of devJar) cookieJar.set(k, v);
    expect(await getCurrentAdmin("full")).toBeNull();

    await loginAs("owner2@firma.bg", "editor", "owner");
    await setAdminAccessAction(fd({ adminId: dev.admin.id, status: "active" }));
    expect((await row(dev.admin.id)).status).toBe("active");
    expect((await audit()).map((e) => e.action)).toEqual(["admin.block", "admin.unblock"]);
  });

  it("nobody changes their own rights", async () => {
    const { admin: owner } = await loginAs("owner@firma.bg", "editor", "owner");
    await setAdminRoleAction(fd({ adminId: owner.id, role: "viewer" }));
    await setAdminAccessAction(fd({ adminId: owner.id, status: "blocked" }));
    await setAdminRoleAction(fd({ adminId: owner.id, role: "editor" }));
    expect(await row(owner.id)).toMatchObject({ role: "editor", status: "active", kind: "owner" });
    expect(await audit()).toHaveLength(0);
  });

  it("a non-owner actor is refused before anything changes, so the sole owner stays", async () => {
    const { admin: soleOwner } = await createAdmin({ email: "owner@firma.bg", role: "editor", kind: "owner" });
    const { admin: dev } = await createAdmin({ email: "dev@firma.bg", role: "editor", kind: "support" });
    const actor = { id: dev.id, email: dev.email };

    expect(await changeAdminAccess(actor, soleOwner.id, { status: "blocked" })).toBe("forbidden");
    expect(await changeAdminAccess(actor, soleOwner.id, { role: "viewer" })).toBe("forbidden");
    expect(await row(soleOwner.id)).toMatchObject({ role: "editor", status: "active" });
    expect(await audit()).toHaveLength(0);
  });

  it("an owner can step down another owner while one stays", async () => {
    const { admin: other } = await createAdmin({ email: "owner2@firma.bg", role: "editor", kind: "owner" });
    await loginAs("owner@firma.bg", "editor", "owner");
    await setAdminAccessAction(fd({ adminId: other.id, status: "blocked" }));
    expect((await row(other.id)).status).toBe("blocked");
  });

  it("a made-up admin id changes nothing", async () => {
    const owner = await loginAs("owner@firma.bg", "editor", "owner");
    const actor = { id: owner.admin.id, email: owner.admin.email };
    expect(await changeAdminAccess(actor, "not-an-id", { role: "viewer" })).toBe("not_found");
    expect(await changeAdminAccess(actor, "00000000-0000-0000-0000-000000000000", { role: "viewer" })).toBe("not_found");
  });
});

describeDb("the owner rule holds for the type change too", () => {
  it("a sole owner cannot step down, not even with their own id in upper case", async () => {
    const { admin: owner } = await loginAs("owner@firma.bg", "editor", "owner");
    await setAdminRoleAction(fd({ adminId: owner.id.toUpperCase(), role: "editor" }));
    await setAdminRoleAction(fd({ adminId: owner.id.toUpperCase(), role: "viewer" }));
    await setAdminAccessAction(fd({ adminId: owner.id.toUpperCase(), status: "blocked" }));
    expect(await row(owner.id)).toMatchObject({ kind: "owner", role: "editor", status: "active" });
    expect(await audit()).toHaveLength(0);
  });

  it("the type change is journaled and cannot remove the last owner", async () => {
    const { admin: dev } = await createAdmin({ email: "dev@firma.bg", role: "editor", kind: "support" });
    const { admin: soleOwner } = await createAdmin({ email: "owner@firma.bg", role: "editor", kind: "owner" });
    const actor = { id: dev.id, email: dev.email };
    expect(await changeAdminAccess(actor, soleOwner.id, { kind: "support" })).toBe("forbidden");

    const { admin: owner } = await loginAs("owner2@firma.bg", "editor", "owner");
    const me = { id: owner.id, email: owner.email };
    expect(await changeAdminAccess(me, dev.id, { kind: "owner" })).toBe("ok");
    expect((await audit())[0]).toMatchObject({ action: "admin.kind_change", targetId: dev.id });
    expect(await changeAdminAccess(me, dev.id, { kind: "owner" })).toBe("unchanged");
  });

  it("an owner who was just blocked cannot finish a change", async () => {
    const { admin: blocked } = await createAdmin({ email: "gone@firma.bg", role: "editor", kind: "owner", status: "blocked" });
    const { admin: target } = await createAdmin({ email: "target@firma.bg", role: "viewer" });
    await createAdmin({ email: "owner@firma.bg", role: "editor", kind: "owner" });
    expect(await changeAdminAccess({ id: blocked.id, email: blocked.email }, target.id, { role: "editor" })).toBe("forbidden");
    expect((await row(target.id)).role).toBe("viewer");
  });

  it("blocking removes the unused invite and reset links of that admin", async () => {
    const { admin: dev } = await createAdmin({ email: "dev@firma.bg", role: "editor", kind: "support" });
    await getDb().insert(tables.emailTokens).values({
      tokenHash: "h".repeat(64),
      purpose: "reset_password",
      subjectType: "admin",
      subjectId: dev.id,
      expiresAt: new Date(Date.now() + 60_000),
    });
    const { admin: owner } = await loginAs("owner@firma.bg", "editor", "owner");
    await changeAdminAccess({ id: owner.id, email: owner.email }, dev.id, { status: "blocked" });
    expect(await getDb().select().from(tables.emailTokens).where(eq(tables.emailTokens.subjectId, dev.id))).toHaveLength(0);
  });

  it("an owner who has not set a password yet does not count as the remaining owner", async () => {
    const { admin: other } = await createAdmin({ email: "pending@firma.bg", role: "editor", kind: "owner", passwordMustChange: true });
    const { admin: owner } = await loginAs("owner@firma.bg", "editor", "owner");
    // The only OTHER owner who could keep the portal alive is not usable yet,
    // so stepping the real owner down through another path must still fail.
    expect(await changeAdminAccess({ id: other.id, email: other.email }, owner.id, { role: "viewer" })).toBe("forbidden");
  });
});

describeDb("only an owner makes owners", () => {
  it("a support editor cannot invite an owner (nothing is created)", async () => {
    const { secret } = await loginAs("dev@firma.bg", "editor", "support");
    const state = await createAdminAction(
      initialFormState,
      fd({ email: "sneaky@firma.bg", role: "owner", password: PASSWORD, code: await codeFor(secret) }),
    );
    expect(state.status).toBe("error");
    const found = await getDb().select().from(tables.admins).where(eq(tables.admins.email, "sneaky@firma.bg"));
    expect(found).toHaveLength(0);
  });
});

describeDb("deleting an admin", () => {
  const remove = (targetId: string, code: string, password = PASSWORD) =>
    deleteAdminAction(initialFormState, fd({ targetId, password, code }));
  const exists = async (id: string) =>
    (await getDb().select().from(tables.admins).where(eq(tables.admins.id, id))).length === 1;

  it("only an owner, with password and code; never themselves; journaled", async () => {
    const { admin: target } = await createAdmin({ email: "gone@firma.bg", role: "editor" });

    const editor = await loginAs("editor@firma.bg", "editor", "support");
    await remove(target.id, await codeFor(editor.secret));
    expect(await exists(target.id)).toBe(true);

    const owner = await loginAs("owner@firma.bg", "editor", "owner");
    await remove(target.id, await codeFor(owner.secret), "Wrong-pass9");
    await remove(owner.admin.id, await codeFor(owner.secret));
    expect(await exists(target.id)).toBe(true);
    expect(await exists(owner.admin.id)).toBe(true);

    vi.useFakeTimers({ toFake: ["Date"] }); // a new 2FA step: a code works once
    vi.setSystemTime(Date.now() + 60_000);
    await remove(target.id, await codeFor(owner.secret, Math.floor(Date.now() / 1000)));
    vi.useRealTimers();
    expect(await exists(target.id)).toBe(false);
    expect((await audit()).map((e) => e.action)).toContain("admin.delete");
  });
});
