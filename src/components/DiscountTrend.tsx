import type { TrendPoint } from '../lib/metrics';
import { DISCOUNT_THRESHOLD, overThresholdPoints } from '../lib/metrics';

interface DiscountTrendProps {
  points: TrendPoint[];
  months: string[];
}

const WIDTH = 960;
const HEIGHT = 320;
const PAD_LEFT = 62;
const PAD_RIGHT = 32;
const PAD_TOP = 26;
const PAD_BOTTOM = 62;
const PLOT_WIDTH = WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_HEIGHT = HEIGHT - PAD_TOP - PAD_BOTTOM;
const MIN = 8;
const MAX = 15;

export function trendLabel(month: string): string {
  return month.slice(2);
}

export default function DiscountTrend({ points, months }: DiscountTrendProps) {
  const flagged = overThresholdPoints(points);
  const step = points.length > 1 ? PLOT_WIDTH / (points.length - 1) : PLOT_WIDTH;
  const xOf = (index: number) => PAD_LEFT + index * step;
  const yOf = (value: number) => PAD_TOP + PLOT_HEIGHT - ((value - MIN) / (MAX - MIN)) * PLOT_HEIGHT;
  const polyline = points.map((point, index) => xOf(index) + ',' + yOf(point.value)).join(' ');
  const flaggedMonths = flagged.map((index) => months[index]);

  return (
    <div className="discount-trend" data-testid="discount-trend">
      <svg viewBox={'0 0 ' + WIDTH + ' ' + HEIGHT} role="img" aria-label="平均折扣率趋势，超过 12% 的月份标红">
        {[8, 10, 12, 14].map((tick) => (
          <g key={tick}>
            <line className="axis-grid" x1={PAD_LEFT} y1={yOf(tick)} x2={WIDTH - PAD_RIGHT} y2={yOf(tick)} />
            <text className="axis-label" x={PAD_LEFT - 10} y={yOf(tick) + 4} textAnchor="end">
              {tick}%
            </text>
          </g>
        ))}
        <line
          className="threshold-line"
          data-testid="threshold-line"
          x1={PAD_LEFT}
          y1={yOf(DISCOUNT_THRESHOLD)}
          x2={WIDTH - PAD_RIGHT}
          y2={yOf(DISCOUNT_THRESHOLD)}
        />
        <text className="threshold-label" x={PAD_LEFT + 8} y={yOf(DISCOUNT_THRESHOLD) - 8} textAnchor="start">
          虚构阈值 12%
        </text>
        <polyline className="trend-line" points={polyline} />
        {points.map((point, index) => {
          const isOver = point.value > DISCOUNT_THRESHOLD;
          return (
            <g
              key={point.month}
              data-testid={'trend-point-' + index}
              data-month={point.month}
              data-value={point.value}
              data-over={String(isOver)}
            >
              <circle
                cx={xOf(index)}
                cy={yOf(point.value)}
                r={isOver ? 7 : 5}
                className={isOver ? 'trend-dot is-over' : 'trend-dot'}
              />
              <text
                className={isOver ? 'trend-value is-over' : 'trend-value'}
                x={xOf(index)}
                y={yOf(point.value) - 14}
                textAnchor="middle"
              >
                {point.value.toFixed(1)}
              </text>
              <text className="trend-month" x={xOf(index)} y={PAD_TOP + PLOT_HEIGHT + 24} textAnchor="middle">
                {trendLabel(point.month)}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="chart-note" data-testid="trend-caption">
        统计区间 {months[0]} 至 {months[months.length - 1]}；高于 12% 的月份共 <b>{flagged.length}</b> 个（
        {flaggedMonths.join('、')}），对应数据点以红色标注。
      </p>
    </div>
  );
}
