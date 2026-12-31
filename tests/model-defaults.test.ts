import { afterEach, describe, expect, it } from "vitest";
import normsJson from "../src/generated/norms.json";
import rubricJson from "../src/generated/rubric.json";
import { liveModelSettings } from "../src/lib/rq/model";

const keys = ["RQ_MODEL_PROVIDER", "RQ_MODEL_NAME", "RQ_MODEL_BASE_URL"] as const;
const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));

afterEach(() => {
  for (const key of keys) {
    if (previous[key] === undefined) delete process.env[key];
    else process.env[key] = previous[key];
  }
});

describe("live scoring model defaults", () => {
  it("defaults to Gemini Flash on the OpenAI-compatible endpoint", () => {
    for (const key of keys) delete process.env[key];
    expect(liveModelSettings()).toEqual({
      provider: "gemini",
      model: "gemini-3.8-flash",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    });
  });

  it("keeps provider, model and endpoint as optional overrides", () => {
    process.env.RQ_MODEL_PROVIDER = "openai";
    process.env.RQ_MODEL_NAME = "gpt-4o-mini";
    process.env.RQ_MODEL_BASE_URL = "https://api.openai.com/v1/";
    expect(liveModelSettings()).toEqual({
      provider: "openai",
      model: "gpt-4o-mini",
      baseUrl: "https://api.openai.com/v1",
    });
  });

  it("scores with rq-blind-3 and the recentred calibration", () => {
    expect(rubricJson.rubric_version).toBe("rq-blind-3");
    expect(normsJson.calibration.core_mean).toBe(93.59);
    expect(normsJson.calibration.core_sd).toBe(8.1563);
  });
});
