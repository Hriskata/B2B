import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb, tables } from "@/db";
import { changeAdminAccess } from "@/lib/admin/admins";
import { getCurrentAdmin } from "@/lib/auth/current";
import { initialFormState } from "@/lib/form-state";
import { canManageAccess } from "@/lib/permissions";
import { codeFor, createAdmin, fd, PASSWORD } from "@/test/factories";
import { cookieJar, redirectedTo } from "@/test/next-mocks";
import { adminLoginAction, adminVerifyAction } from "./actions";
import { createAdminAction, setAdminAccessAction, setAdminKindAction, setAdminRoleAction } from "./manage-actions";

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
    await setAdminKindAction(fd({ adminId: owner.id, kind: "support" }));
    expect(await row(owner.id)).toMatchObject({ role: "editor", status: "active", kind: "owner" });
    expect(await audit()).toHaveLength(0);
  });

  it("never leaves the portal without an owner who may manage admins", async () => {
    const { admin: soleOwner } = await createAdmin({ email: "owner@firma.bg", role: "editor", kind: "owner" });
    const { admin: dev } = await createAdmin({ email: "dev@firma.bg", role: "editor", kind: "support" });
    const actor = { id: dev.id, email: dev.email };

    expect(await changeAdminAccess(actor, soleOwner.id, { status: "blocked" })).toBe("last_owner");
    expect(await changeAdminAccess(actor, soleOwner.id, { role: "viewer" })).toBe("last_owner");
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

describeDb("only an owner makes owners", () => {
  it("a support editor cannot invite an owner (nothing is created)", async () => {
    const { secret } = await loginAs("dev@firma.bg", "editor", "support");
    const state = await createAdminAction(
      initialFormState,
      fd({ email: "sneaky@firma.bg", role: "editor", kind: "owner", password: PASSWORD, code: await codeFor(secret) }),
    );
    expect(state.status).toBe("error");
    const found = await getDb().select().from(tables.admins).where(eq(tables.admins.email, "sneaky@firma.bg"));
    expect(found).toHaveLength(0);
  });
});
