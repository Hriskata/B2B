import { afterEach, describe, expect, it, vi } from "vitest";
import { trackEvent } from "./analytics-events";
import { GA_SCRIPT_ID } from "./consent";

type Fake = { dataLayer?: unknown[] };

function setup(scriptPresent: boolean) {
  const win: Fake = {};
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", { getElementById: (id: string) => (scriptPresent && id === GA_SCRIPT_ID ? {} : null) });
  return win;
}

afterEach(() => vi.unstubAllGlobals());

describe("trackEvent", () => {
  it("sends nothing without the analytics script (no consent)", () => {
    const win = setup(false);
    trackEvent("cta_click", { place: "hero", cta: "inquiry" });
    expect(win.dataLayer).toBeUndefined();
  });

  it("pushes a gtag event once the script is on the page", () => {
    const win = setup(true);
    trackEvent("cta_click", { place: "hero", cta: "inquiry" });
    expect(win.dataLayer).toHaveLength(1);
    expect(Array.from(win.dataLayer![0] as ArrayLike<unknown>)).toEqual([
      "event",
      "cta_click",
      { place: "hero", cta: "inquiry" },
    ]);
  });

  it("does nothing on the server", () => {
    expect(() => trackEvent("registration_started")).not.toThrow();
  });
});
