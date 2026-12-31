export interface ChartPoint {
  x: number;
  y: number;
}

export interface DistributionChart {
  width: number;
  height: number;
  plot: { left: number; right: number; top: number; bottom: number };
  xMin: number;
  xMax: number;
  yMax: number;
  curve: ChartPoint[];
  areaPath: string;
  linePath: string;
  meanX: number;
  sdLowX: number;
  sdHighX: number;
  ticks: { value: number; x: number }[];
}

const WIDTH = 560;
const HEIGHT = 320;
const PLOT = { left: 22, right: 542, top: 52, bottom: 248 };

function gaussian(z: number): number {
  return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
}

export function silvermanBandwidth(values: number[], sd: number): number {
  const n = Math.max(values.length, 1);
  const spread = sd > 0 ? sd : 1;
  return Math.max(3, 1.06 * spread * n ** -0.2);
}

export function densityAt(values: number[], x: number, bandwidth: number): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (const value of values) {
    sum += gaussian((x - value) / bandwidth);
  }
  return sum / (values.length * bandwidth);
}

function xScale(value: number, xMin: number, xMax: number): number {
  return PLOT.left + ((value - xMin) / (xMax - xMin)) * (PLOT.right - PLOT.left);
}

function yScale(density: number, yMax: number): number {
  return PLOT.bottom - (density / yMax) * (PLOT.bottom - PLOT.top);
}

export function buildDistributionChart(values: number[], mean: number, sd: number): DistributionChart {
  const dataMin = Math.min(...values, mean - sd);
  const dataMax = Math.max(...values, mean + sd);
  const xMin = Math.floor((dataMin - 16) / 10) * 10;
  const xMax = Math.ceil((dataMax + 16) / 10) * 10;
  const bandwidth = silvermanBandwidth(values, sd);
  const steps = 160;
  const xs = Array.from({ length: steps + 1 }, (_, index) => xMin + ((xMax - xMin) * index) / steps);
  const densities = xs.map((x) => densityAt(values, x, bandwidth));
  const yMax = Math.max(...densities, 1e-6) * 1.12;
  const curve = xs.map((x, index) => ({
    x: xScale(x, xMin, xMax),
    y: yScale(densities[index], yMax),
  }));
  const linePath = curve.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(" ");
  const areaPath = `${linePath} L${curve[curve.length - 1].x.toFixed(2)} ${PLOT.bottom} L${curve[0].x.toFixed(2)} ${PLOT.bottom} Z`;
  const ticks: { value: number; x: number }[] = [];
  const firstTick = Math.ceil(xMin / 20) * 20;
  for (let value = firstTick; value <= xMax; value += 20) {
    ticks.push({ value, x: xScale(value, xMin, xMax) });
  }
  return {
    width: WIDTH,
    height: HEIGHT,
    plot: PLOT,
    xMin,
    xMax,
    yMax,
    curve,
    areaPath,
    linePath,
    meanX: xScale(mean, xMin, xMax),
    sdLowX: xScale(mean - sd, xMin, xMax),
    sdHighX: xScale(mean + sd, xMin, xMax),
    ticks,
  };
}
