import { describe, expect, it } from "vitest";
import normsJson from "../src/generated/norms.json";
import { buildDistributionChart, densityAt, silvermanBandwidth } from "../src/lib/rq/distribution";
import type { Norms } from "../src/lib/rq/types";

const norms = normsJson as Norms;

describe("benchmark distribution curve", () => {
  it("places the mean and one-SD lines from the position summary", () => {
    const { mean, sd, n } = norms.position.summary;
    expect(norms.position.rq_values).toHaveLength(n);
    const chart = buildDistributionChart(norms.position.rq_values, mean, sd);
    const span = chart.plot.right - chart.plot.left;
    const xOf = (value: number) => chart.plot.left + ((value - chart.xMin) / (chart.xMax - chart.xMin)) * span;
    expect(chart.meanX).toBeCloseTo(xOf(mean), 5);
    expect(chart.sdLowX).toBeCloseTo(xOf(mean - sd), 5);
    expect(chart.sdHighX).toBeCloseTo(xOf(mean + sd), 5);
    expect(chart.sdLowX).toBeLessThan(chart.meanX);
    expect(chart.meanX).toBeLessThan(chart.sdHighX);
    expect(chart.linePath.startsWith("M")).toBe(true);
  });

  it("builds a density that is higher near the observed scores than far outside them", () => {
    const values = norms.position.rq_values;
    const bandwidth = silvermanBandwidth(values, norms.position.summary.sd);
    const nearMean = densityAt(values, norms.position.summary.mean, bandwidth);
    const farBelow = densityAt(values, norms.position.summary.min - 40, bandwidth);
    expect(nearMean).toBeGreaterThan(farBelow);
  });
});
