import type { FunnelRow } from '../lib/metrics';

interface FunnelProps {
  rows: FunnelRow[];
}

const WIDTH = 960;
const HEIGHT = 356;
const BAND_HEIGHT = 48;
const GAP = 6;
const TOP = 10;
const LABEL_X = 118;
const FUNNEL_LEFT = 132;
const FUNNEL_WIDTH = 640;
const RATE_X = 940;

export default function Funnel({ rows }: FunnelProps) {
  const max = Math.max.apply(null, rows.map((row) => row.count));
  const center = FUNNEL_LEFT + FUNNEL_WIDTH / 2;
  const widthOf = (count: number) => Math.max(72, (count / max) * FUNNEL_WIDTH);
  const overall = rows.length ? (rows[rows.length - 1].count / rows[0].count) * 100 : 0;

  return (
    <div className="funnel" data-testid="funnel">
      <svg viewBox={'0 0 ' + WIDTH + ' ' + HEIGHT} role="img" aria-label="招商漏斗六层转化">
        {rows.map((row, index) => {
          const topWidth = widthOf(row.count);
          const bottomWidth = index + 1 < rows.length ? widthOf(rows[index + 1].count) : topWidth * 0.74;
          const y = TOP + index * (BAND_HEIGHT + GAP);
          const path =
            'M ' + (center - topWidth / 2) + ' ' + y +
            ' L ' + (center + topWidth / 2) + ' ' + y +
            ' L ' + (center + bottomWidth / 2) + ' ' + (y + BAND_HEIGHT) +
            ' L ' + (center - bottomWidth / 2) + ' ' + (y + BAND_HEIGHT) + ' Z';
          return (
            <g key={row.key} data-testid={'funnel-stage-' + row.key} data-count={row.count}>
              <text className="funnel-label" x={LABEL_X} y={y + BAND_HEIGHT / 2 + 5} textAnchor="end">
                {row.label}
              </text>
              <path d={path} className="funnel-band" />
              <text className="funnel-count" x={center} y={y + BAND_HEIGHT / 2 + 5} textAnchor="middle">
                {row.count}
              </text>
              <text className="funnel-rate" x={RATE_X} y={y + BAND_HEIGHT / 2 + 5} textAnchor="end">
                {row.vsPrev === null ? '起始层' : row.vsPrev.toFixed(1) + '%'}
              </text>
              <text className="funnel-rate-hint" x={RATE_X} y={y + BAND_HEIGHT / 2 + 18} textAnchor="end">
                {row.vsPrev === null ? '较上一层' : '累计 ' + row.vsFirst.toFixed(1) + '%'}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="chart-note" data-testid="funnel-overall">
        线索到签约整体转化 <b>{overall.toFixed(1)}%</b>，右侧百分比为较上一层的阶段转化率，行业参考值 6%-9%。
      </p>
    </div>
  );
}
