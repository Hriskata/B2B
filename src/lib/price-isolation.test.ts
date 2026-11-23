import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// No price may reach a guest or a customer (decided 24.11.2026). The price
// table may be read only by the admin portal code, the schema and test
// helpers; any other file that touches it fails here.
const ROOT = path.join(process.cwd(), "src");
const ALLOWED = [
  path.join("src", "lib", "admin") + path.sep,
  path.join("src", "db") + path.sep,
  path.join("src", "test") + path.sep,
  path.join("src", "app", "(bg)", "admin") + path.sep,
];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : [full];
  });
}

describe("price isolation", () => {
  it("only admin code reads the price table", () => {
    const offenders = files(ROOT)
      .filter((f) => /\.(ts|tsx)$/.test(f))
      .map((f) => path.relative(process.cwd(), f))
      .filter((f) => f !== path.join("src", "lib", "price-isolation.test.ts"))
      .filter((f) => !f.endsWith(".test.ts") && !f.endsWith(".test.tsx"))
      .filter((f) => !ALLOWED.some((a) => f.startsWith(a)))
      .filter((f) => /productPrices|product_prices/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });

  it("there is no price endpoint", () => {
    expect(files(path.join(ROOT, "app", "api")).some((f) => /price/i.test(f))).toBe(false);
  });
});
