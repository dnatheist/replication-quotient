import { describe, expect, it } from "vitest";
import { botProblem, plausibilityProblem } from "../src/lib/rq/guard";

const methods = `${"We measured plant height in 40 plots. ".repeat(20)} Materials and methods. Results are reported below.`;

describe("cheap score checks", () => {
  it("rejects short text and text with no methods-like content", () => {
    expect(plausibilityProblem("too short")).toBe("too_short");
    expect(plausibilityProblem("hello world ".repeat(50))).toBe("not_methods");
    expect(plausibilityProblem(methods)).toBeNull();
  });

  it("rejects a filled honeypot and a form submitted too quickly", () => {
    const started = new Date(Date.now() - 10_000).toISOString();
    expect(botProblem({ honeypot: "http://spam.test", startedAt: started, turnstileToken: "", turnstileRequired: false })).toBe("honeypot");
    expect(
      botProblem({
        honeypot: "",
        startedAt: new Date().toISOString(),
        turnstileToken: "",
        turnstileRequired: false,
      }),
    ).toBe("timing");
    expect(botProblem({ honeypot: "", startedAt: started, turnstileToken: "", turnstileRequired: false })).toBeNull();
  });
});
