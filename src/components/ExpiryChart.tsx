import type { MonthBucket } from '../lib/metrics';

interface ExpiryChartProps {
  buckets: MonthBucket[];
  selected: string | null;
  onSelect: (month: string) => void;
}

const WIDTH = 960;
const HEIGHT = 300;
const PAD_LEFT = 64;
const PAD_RIGHT = 24;
const PAD_TOP = 28;
const PAD_BOTTOM = 56;
const PLOT_WIDTH = WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_HEIGHT = HEIGHT - PAD_TOP - PAD_BOTTOM;

export function monthLabel(month: string): string {
  return month.slice(5) + '月';
}

export default function ExpiryChart({ buckets, selected, onSelect }: ExpiryChartProps) {
  const max = Math.max.apply(null, buckets.map((bucket) => bucket.area));
  const step = PLOT_WIDTH / buckets.length;
  const barWidth = step * 0.52;
  const ticks = [0, 500, 1000, 1500, 2000].filter((tick) => tick <= max + 200);
  const yOf = (value: number) => PAD_TOP + PLOT_HEIGHT - (value / (max * 1.12)) * PLOT_HEIGHT;

  return (
    <div className="expiry-chart" data-testid="expiry-chart">
      <svg viewBox={'0 0 ' + WIDTH + ' ' + HEIGHT} role="img" aria-label="未来十二个月租约到期面积与企业数">
        {ticks.map((tick) => (
          <g key={tick}>
            <line className="axis-grid" x1={PAD_LEFT} y1={yOf(tick)} x2={WIDTH - PAD_RIGHT} y2={yOf(tick)} />
            <text className="axis-label" x={PAD_LEFT - 10} y={yOf(tick) + 4} textAnchor="end">
              {tick}
            </text>
          </g>
        ))}
        <text className="axis-unit" x={PAD_LEFT - 10} y={PAD_TOP - 12} textAnchor="end">
          面积 ㎡
        </text>
        {buckets.map((bucket, index) => {
          const height = (bucket.area / (max * 1.12)) * PLOT_HEIGHT;
          const x = PAD_LEFT + index * step + (step - barWidth) / 2;
          const y = PAD_TOP + PLOT_HEIGHT - height;
          const isSelected = selected === bucket.month;
          return (
            <g
              key={bucket.month}
              className={isSelected ? 'bar-group is-selected' : 'bar-group'}
              data-testid={'expiry-bar-' + bucket.month}
              data-area={bucket.area}
              data-enterprises={bucket.enterprises}
              role="button"
              tabIndex={0}
              aria-label={
                bucket.month + ' 到期 ' + bucket.area + ' ㎡，' + bucket.enterprises + ' 家企业，点击查看清单'
              }
              onClick={() => onSelect(bucket.month)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') onSelect(bucket.month);
              }}
            >
              <rect x={x} y={y} width={barWidth} height={height} rx={4} className="bar-rect" />
              <text className="bar-value" x={x + barWidth / 2} y={y - 8} textAnchor="middle">
                {bucket.area}
              </text>
              <text className="bar-month" x={x + barWidth / 2} y={PAD_TOP + PLOT_HEIGHT + 22} textAnchor="middle">
                {monthLabel(bucket.month)}
              </text>
              <text className="bar-enterprise" x={x + barWidth / 2} y={PAD_TOP + PLOT_HEIGHT + 40} textAnchor="middle">
                {bucket.enterprises} 家
              </text>
            </g>
          );
        })}
        <line className="axis-base" x1={PAD_LEFT} y1={PAD_TOP + PLOT_HEIGHT} x2={WIDTH - PAD_RIGHT} y2={PAD_TOP + PLOT_HEIGHT} />
      </svg>
      <p className="chart-note">柱高为当月到期面积，柱下标注到期企业数；点击任意柱子下钻企业清单。</p>
    </div>
  );
}
