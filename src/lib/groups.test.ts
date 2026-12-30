import { describe, expect, it, onTestFinished, vi } from "vitest";
import { listGroupsOrBuiltIn } from "./groups";
import { SERIES_KEYS } from "./series";

const database = vi.hoisted(() => ({ down: false }));
vi.mock("@/db", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/db")>();
  return {
    ...real,
    getDb: () => {
      if (database.down) throw new Error("database down");
      return real.getDb();
    },
  };
});

describe("catalog groups without a database", () => {
  it("falls back to the built-in series instead of failing the page", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    database.down = true;
    onTestFinished(() => {
      database.down = false;
    });

    expect((await listGroupsOrBuiltIn("bg")).map((g) => g.key)).toEqual([...SERIES_KEYS]);
  });
});
