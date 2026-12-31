import normsJson from "@/generated/norms.json";
import { buildDistributionChart } from "@/lib/rq/distribution";
import type { Norms } from "@/lib/rq/types";

const norms = normsJson as Norms;

function formatScore(value: number): string {
  return value.toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
}

export function RqDistribution({
  copy,
}: {
  copy: {
    chart_title: string;
    chart_desc: string;
    chart_mean: string;
    chart_axis: string;
    chart_caption: string;
  };
}) {
  const { mean, sd, n } = norms.position.summary;
  const chart = buildDistributionChart(norms.position.rq_values, mean, sd);
  const meanLabel = formatScore(mean);
  const sdLabel = formatScore(sd);
  const lowLabel = formatScore(mean - sd);
  const highLabel = formatScore(mean + sd);

  return (
    <figure className="rq-distribution">
      <svg
        viewBox={`0 0 ${chart.width} ${chart.height}`}
        role="img"
        aria-labelledby="rq-distribution-title rq-distribution-desc"
      >
        <title id="rq-distribution-title">{copy.chart_title}</title>
        <desc id="rq-distribution-desc">
          {copy.chart_desc
            .replace("{n}", String(n))
            .replace("{mean}", meanLabel)
            .replace("{sd}", sdLabel)
            .replace("{low}", lowLabel)
            .replace("{high}", highLabel)}
        </desc>
        <rect
          x={chart.sdLowX}
          y={chart.plot.top}
          width={Math.max(0, chart.sdHighX - chart.sdLowX)}
          height={chart.plot.bottom - chart.plot.top}
          className="rq-distribution-band"
        />
        <path d={chart.areaPath} className="rq-distribution-area" />
        <path d={chart.linePath} className="rq-distribution-curve" />
        <line
          x1={chart.sdLowX}
          x2={chart.sdLowX}
          y1={chart.plot.top}
          y2={chart.plot.bottom}
          className="rq-distribution-sd"
        />
        <line
          x1={chart.sdHighX}
          x2={chart.sdHighX}
          y1={chart.plot.top}
          y2={chart.plot.bottom}
          className="rq-distribution-sd"
        />
        <line
          x1={chart.meanX}
          x2={chart.meanX}
          y1={chart.plot.top - 8}
          y2={chart.plot.bottom}
          className="rq-distribution-mean"
        />
        <text x={chart.sdLowX} y={chart.plot.top - 14} textAnchor="middle" className="rq-distribution-label">
          −1 SD
        </text>
        <text x={chart.meanX} y={22} textAnchor="middle" className="rq-distribution-mean-label">
          {copy.chart_mean.replace("{mean}", meanLabel)}
        </text>
        <text x={chart.sdHighX} y={chart.plot.top - 14} textAnchor="middle" className="rq-distribution-label">
          +1 SD
        </text>
        <line
          x1={chart.plot.left}
          x2={chart.plot.right}
          y1={chart.plot.bottom}
          y2={chart.plot.bottom}
          className="rq-distribution-axis"
        />
        {chart.ticks.map((tick) => (
          <g key={tick.value}>
            <line x1={tick.x} x2={tick.x} y1={chart.plot.bottom} y2={chart.plot.bottom + 6} className="rq-distribution-axis" />
            <text x={tick.x} y={chart.plot.bottom + 24} textAnchor="middle" className="rq-distribution-tick">
              {tick.value}
            </text>
          </g>
        ))}
        <text x={(chart.plot.left + chart.plot.right) / 2} y={chart.height - 10} textAnchor="middle" className="rq-distribution-axis-title">
          {copy.chart_axis}
        </text>
      </svg>
      <figcaption>
        {copy.chart_caption.replace("{n}", String(n)).replace("{mean}", meanLabel).replace("{sd}", sdLabel)}
      </figcaption>
    </figure>
  );
}
