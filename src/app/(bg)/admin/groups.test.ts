import { describe, expect, it } from "vitest";
import { getDb, tables } from "@/db";
import { listPublicProducts } from "@/lib/catalog";
import { initialFormState } from "@/lib/form-state";
import { listGroups } from "@/lib/groups";
import { proxy } from "@/proxy";
import { codeFor, createAdmin, fd, PASSWORD } from "@/test/factories";
import { redirectedTo, cookieJar } from "@/test/next-mocks";
import { NextRequest } from "next/server";
import { adminLoginAction, adminVerifyAction } from "./actions";
import { createGroupAction, deleteGroupAction, saveProductAction } from "./manage-actions";

const describeDb = describe.skipIf(!process.env.TEST_DATABASE_URL);

async function loginAs(role: "viewer" | "editor") {
  const { secret } = await createAdmin({ email: `${role}@firma.bg`, role });
  cookieJar.clear();
  await redirectedTo(() => adminLoginAction(initialFormState, fd({ email: `${role}@firma.bg`, password: PASSWORD })));
  const code = await codeFor(secret);
  await redirectedTo(() => adminVerifyAction(initialFormState, fd({ code })));
}

const add = (nameBg: string, nameEn: string) => createGroupAction(initialFormState, fd({ nameBg, nameEn }));
const groups = () => getDb().select().from(tables.productGroups);

describeDb("added product groups (D-45)", () => {
  it("a viewer can neither add nor delete a group", async () => {
    await getDb().insert(tables.productGroups).values({ key: "kept", nameBg: "Остава", nameEn: "Kept" });
    await loginAs("viewer");

    expect((await add("Нова", "New one")).status).toBe("error");
    await deleteGroupAction(fd({ key: "kept" }));

    expect((await groups()).map((g) => g.key)).toEqual(["kept"]);
  });

  it("a new group is listed in both languages, has a page and takes products", async () => {
    await loginAs("editor");

    expect((await add("Външни кутии", "Outdoor boxes")).status).toBe("success");
    expect((await listGroups("bg")).at(-1)).toMatchObject({ key: "outdoor-boxes", name: "Външни кутии" });
    expect((await listGroups("en")).at(-1)).toMatchObject({ name: "Outdoor boxes" });
    const page = await proxy(new NextRequest("http://localhost:3200/series/outdoor-boxes"));
    expect(page.headers.get("x-middleware-next")).toBe("1");

    const product = fd({
      slug: "kutiya",
      name: "Кутия",
      description: "Описание.",
      sortOrder: "0",
      price: "",
      published: "on",
      series: "outdoor-boxes",
    });
    await redirectedTo(() => saveProductAction(initialFormState, product));
    expect((await listPublicProducts())[0].series).toBe("outdoor-boxes");

    // A group with a model in it stays.
    await deleteGroupAction(fd({ key: "outdoor-boxes" }));
    expect(await groups()).toHaveLength(1);
  });

  it("refuses a repeated or built-in address and removes an empty group", async () => {
    await loginAs("editor");
    await add("Първа", "First group");

    expect((await add("Друга", "First Group!")).status).toBe("error");
    expect((await add("Като вградена", "HDS")).status).toBe("error");
    expect((await add("Само кирилица", "Нещо")).status).toBe("error");

    await deleteGroupAction(fd({ key: "first-group" }));
    expect(await groups()).toHaveLength(0);
  });

  it("refuses a mixed-script address and a repeated name", async () => {
    await loginAs("editor");
    await add("Кутии", "Boxes");

    expect((await add("Нова", "Нова серия 5")).status).toBe("error");
    expect((await add("Външни", "Външни ODF")).status).toBe("error");
    expect((await add("кутии", "Other boxes")).status).toBe("error");
    expect((await add("Всички", "Everything")).status).toBe("error");
    expect((await add("Кафе", "Café")).status).toBe("success");
    expect((await groups()).map((g) => g.key).sort()).toEqual(["boxes", "cafe"]);
  });

  it("a series set over a group (older version after a rollback) wins", async () => {
    await getDb().insert(tables.productGroups).values({ key: "boxes", nameBg: "Кутии", nameEn: "Boxes" });
    await getDb()
      .insert(tables.products)
      .values({ slug: "both", name: "Both", description: "d", published: true, groupKey: "boxes", series: "hds" });

    expect((await listPublicProducts())[0].series).toBe("hds");
  });
});
