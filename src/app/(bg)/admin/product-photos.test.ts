import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { getDb, tables } from "@/db";
import { listPublicProducts } from "@/lib/catalog";
import { initialFormState } from "@/lib/form-state";
import { productImageSrc } from "@/lib/product-image-file";
import { createProduct } from "@/test/catalog-factories";
import { codeFor, createAdmin, fd, PASSWORD } from "@/test/factories";
import { cookieJar, redirectedTo } from "@/test/next-mocks";
import { GET } from "@/app/product-images/[hash]/route";
import { adminLoginAction, adminVerifyAction } from "./actions";
import { removePhotoAction, uploadPhotoAction } from "./manage-actions";

const describeDb = describe.skipIf(!process.env.TEST_DATABASE_URL);

async function loginAs(role: "viewer" | "editor") {
  const { secret } = await createAdmin({ email: `${role}@firma.bg`, role });
  cookieJar.clear();
  await redirectedTo(() => adminLoginAction(initialFormState, fd({ email: `${role}@firma.bg`, password: PASSWORD })));
  const code = await codeFor(secret);
  await redirectedTo(() => adminVerifyAction(initialFormState, fd({ code })));
}

function upload(productId: string, bytes: Uint8Array, name = "photo.png") {
  const form = fd({ productId });
  form.set("photo", new File([new Uint8Array(bytes)], name, { type: "image/png" }));
  return uploadPhotoAction(initialFormState, form);
}

const png = () =>
  sharp({ create: { width: 2000, height: 1000, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .png()
    .toBuffer();

const serve = (hash: string) =>
  GET(new Request("http://localhost/product-images/x"), { params: Promise.resolve({ hash }) });

const photos = () => getDb().select().from(tables.productImages);
const newProduct = async () => {
  await createProduct({ slug: "model" });
  return (await getDb().select().from(tables.products))[0].id;
};

describeDb("product photos uploaded from the portal (D-46)", () => {
  it("a viewer can neither upload nor remove", async () => {
    const id = await newProduct();
    await getDb().insert(tables.productImages).values({ productId: id, hash: "a".repeat(64), data: Buffer.from("x") });
    await loginAs("viewer");

    expect((await upload(id, await png())).status).toBe("error");
    await removePhotoAction(fd({ productId: id }));

    expect((await photos()).map((p) => p.hash)).toEqual(["a".repeat(64)]);
  });

  it("is re-encoded, shown on the site, served, and can be removed", async () => {
    const id = await newProduct();
    await loginAs("editor");

    expect((await upload(id, await png())).status).toBe("success");
    const [product] = await listPublicProducts();
    expect(productImageSrc(product.sku, product.imageHash)).toBe(`/product-images/${product.imageHash}`);
    const res = await serve(product.imageHash!);
    expect(res.headers.get("content-type")).toBe("image/webp");
    const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
    expect([meta.format, meta.width, meta.height, meta.hasAlpha]).toEqual(["webp", 1600, 800, true]);

    await removePhotoAction(fd({ productId: id }));
    expect(await photos()).toHaveLength(0);
    expect((await serve(product.imageHash!)).status).toBe(404);
    const actions = (await getDb().select().from(tables.auditLog)).map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(["product.photo_set", "product.photo_remove"]));
  });

  it("refuses what is not a JPG, PNG or WebP picture", async () => {
    const id = await newProduct();
    await loginAs("editor");
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');
    const broken = Buffer.concat([(await png()).subarray(0, 8), Buffer.from("not a picture")]);

    for (const bytes of [svg, broken, Buffer.alloc(6 * 1024 * 1024)]) {
      expect((await upload(id, bytes)).status).toBe("error");
    }
    expect(await photos()).toHaveLength(0);
    expect((await serve("../etc")).status).toBe(404);
  });
});
