import { describe, expect, it } from "vitest";
import { privacyText } from "./privacy";

const EMPTY = { legalName: null, eik: null, address: null, email: null };
const shape = (lang: "bg" | "en") =>
  privacyText(lang, EMPTY).sections.map((s) =>
    s.blocks.map((b) => (typeof b === "string" ? "p" : Array.isArray(b) ? `list${b.length}` : "pending")),
  );

describe("privacy policy draft", () => {
  it("has the same structure in both languages", () => {
    expect(shape("en")).toEqual(shape("bg"));
  });

  it("marks missing operator data instead of inventing it", () => {
    expect(JSON.stringify(privacyText("bg", EMPTY))).toContain("ЧАКА ДАННИ");
    expect(JSON.stringify(privacyText("en", EMPTY))).toContain("DATA PENDING");
  });
});
