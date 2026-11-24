import { describe, expect, it } from "vitest";
import { COUNTRY_CODES, EU_VAT_HINT_EN, parseCompanyNumber, ruleFor } from "@/lib/company-number";
import { PASSWORD_RULES_TEXT, validatePassword } from "@/lib/password-policy";
import { getFormText, localizeState, MESSAGE_KEYS_FOR_TESTS, translateMessage } from "./forms";
import { MESSAGES } from "@/lib/form-state";

const CYRILLIC = /[\u0400-\u04FF]/;

describe("English form text", () => {
  it("has no Bulgarian letters", () => {
    expect(CYRILLIC.test(JSON.stringify(getFormText("en")))).toBe(false);
  });

  it("every English text is a real translation (not equal to the Bulgarian one)", () => {
    const bg = getFormText("bg");
    const en = getFormText("en");
    expect(en.login.submit).not.toBe(bg.login.submit);
    expect(en.inquiry.submit).not.toBe(bg.inquiry.submit);
    expect(en.register.title).not.toBe(bg.register.title);
  });
});

describe("translateMessage", () => {
  it("translates every message of the common set", () => {
    for (const text of Object.values(MESSAGES)) {
      expect(CYRILLIC.test(translateMessage("en", text))).toBe(false);
    }
    expect(CYRILLIC.test(translateMessage("en", PASSWORD_RULES_TEXT))).toBe(false);
  });

  it("translates every known server message", () => {
    for (const key of MESSAGE_KEYS_FOR_TESTS) {
      expect(CYRILLIC.test(translateMessage("en", key))).toBe(false);
    }
  });

  it("translates the password check results", () => {
    const weak = validatePassword("short");
    const common = validatePassword("Password123");
    for (const check of [weak, common]) {
      if (!check.ok) expect(CYRILLIC.test(translateMessage("en", check.message))).toBe(false);
    }
  });

  it("translates messages that carry a number", () => {
    const text = translateMessage("en", "Добавете поне един продукт, с количество от 1 до 100 000 бройки.");
    expect(text).toBe("Add at least one product, with a quantity from 1 to 100,000 units.");
  });

  it("leaves Bulgarian as it is", () => {
    expect(translateMessage("bg", MESSAGES.invalidInput)).toBe(MESSAGES.invalidInput);
  });

  it("translates the messages of a form state", () => {
    const state = localizeState("en", {
      status: "error" as const,
      message: MESSAGES.invalidInput,
      fieldErrors: { email: "Невалиден имейл адрес." },
      nonce: 1,
    });
    expect(state.message).toBe("Please check the data you entered.");
    expect(state.fieldErrors?.email).toBe("Invalid email address.");
  });
});

describe("company number in English", () => {
  it("has an English hint for every EU country and nothing in Bulgarian", () => {
    for (const code of COUNTRY_CODES) {
      const rule = ruleFor(code, "en");
      expect(CYRILLIC.test(rule.label + rule.hint)).toBe(false);
    }
    expect(Object.keys(EU_VAT_HINT_EN).length).toBe(26);
  });

  it("gives English messages and still accepts the same numbers", () => {
    expect(parseCompanyNumber("DE", "", "en")).toEqual({ ok: false, message: "Enter the VAT number." });
    const bad = parseCompanyNumber("DE", "12", "en");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.message).toMatch(/^Invalid format\. DE and 9 digits/);
    expect(parseCompanyNumber("DE", "DE123456789", "en")).toEqual({ ok: true, value: "DE123456789" });
    expect(parseCompanyNumber("BG", "123456789", "en")).toEqual({ ok: true, value: "123456789" });
  });
});

import { readFileSync } from "node:fs";
import path from "node:path";

// A Bulgarian text written in the server code of these forms must have an
// English version, so changing a draft text cannot silently leave the English
// page in Bulgarian.
describe("every server message of the forms is translated", () => {
  const FILES = [
    "src/app/(bg)/(auth)/login/actions.ts",
    "src/app/(bg)/(auth)/register/actions.ts",
    "src/app/(bg)/(auth)/forgot-password/actions.ts",
    "src/app/(bg)/(auth)/reset-password/actions.ts",
    "src/app/(bg)/(auth)/verify-email/actions.ts",
    "src/app/(bg)/inquiry/actions.ts",
    "src/lib/validation.ts",
    "src/lib/password-policy.ts",
    "src/lib/form-state.ts",
  ];
  const LITERAL = /(["'`])((?:(?!\1)[^\\n]|\.)*[\u0400-\u04FF](?:(?!\1)[^\\n]|\.)*)\1/g;

  for (const file of FILES) {
    it(file, () => {
      const code = readFileSync(path.join(process.cwd(), file), "utf8")
        .split("\n")
        .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
        .join("\n")
        // An inserted value (`${...}`) is taken as the digit 1.
        .replace(/\$\{[^}]*\}/g, "1");
      const literals = [...code.matchAll(LITERAL)].map((m) => m[2]);
      for (const text of literals) {
        const en = translateMessage("en", text);
        expect(CYRILLIC.test(en), `no English text for: ${text}`).toBe(false);
      }
    });
  }
});

describe("EU hints", () => {
  it("no English hint is missing", () => {
    for (const code of COUNTRY_CODES) {
      expect(ruleFor(code, "en").hint).not.toMatch(/undefined/);
    }
  });
});
