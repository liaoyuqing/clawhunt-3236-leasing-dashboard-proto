import { Fragment } from 'react';
import type { HeatmapSummary } from '../lib/metrics';
import { TIER_RULES, tierOf } from '../lib/metrics';
import type { ZoneCell } from '../data/mock';
import { FLOORS, ZONES } from '../data/mock';

export function HeatmapLegend({ summary }: { summary: HeatmapSummary }) {
  return (
    <ul className="legend" data-testid="heatmap-legend">
      {TIER_RULES.map((rule) => (
        <li key={rule.tier} data-testid={'legend-tier-' + rule.tier} data-tier={rule.tier}>
          <i className={'swatch tier-' + rule.tier} aria-hidden="true" />
          <span className="legend-label">{rule.label}</span>
          <b className="legend-count">{summary.tierCounts[rule.tier]} 格</b>
        </li>
      ))}
      <li data-testid="legend-unrecorded" className="legend-unrecorded">
        <i className="swatch tier-0" aria-hidden="true" />
        <span className="legend-label">未录入</span>
        <b className="legend-count">{summary.unrecordedCount} 格</b>
      </li>
    </ul>
  );
}

interface HeatmapProps {
  cells: ZoneCell[];
  summary: HeatmapSummary;
  activeId: string | null;
  onSelect: (cell: ZoneCell) => void;
}

export default function Heatmap({ cells, summary, activeId, onSelect }: HeatmapProps) {
  return (
    <div className="heatmap" data-testid="heatmap">
      <HeatmapLegend summary={summary} />
      <div
        className="heat-grid"
        style={{ gridTemplateColumns: '76px repeat(' + ZONES.length + ', minmax(0, 1fr))' }}
      >
        <span className="heat-corner">楼层 / 分区</span>
        {ZONES.map((zone) => (
          <span key={zone} className="heat-zone">
            分区 {zone}
          </span>
        ))}
        {FLOORS.map((floor) => (
          <Fragment key={floor}>
            <span className="heat-floor">{floor}</span>
            {ZONES.map((zone) => {
              const cell = cells.find((item) => item.floor === floor && item.zone === zone);
              if (!cell) return <span key={zone} />;
              const tier = tierOf(cell.rate);
              const className =
                'cell ' +
                (tier === null ? 'tier-0' : 'tier-' + tier) +
                (activeId === cell.id ? ' is-active' : '');
              return (
                <button
                  key={zone}
                  type="button"
                  className={className}
                  data-testid={'cell-' + cell.id}
                  data-tier={tier === null ? 0 : tier}
                  data-recorded={String(cell.recorded)}
                  onClick={() => onSelect(cell)}
                  aria-label={
                    cell.floor + ' 分区' + cell.zone + ' ' + (cell.recorded ? '出租率 ' + cell.rate?.toFixed(1) + '%' : '未录入房源')
                  }
                >
                  <span className="cell-rate">{cell.recorded ? cell.rate?.toFixed(1) + '%' : '未录入'}</span>
                  <span className="cell-sub">
                    {cell.recorded ? cell.leasedArea + ' / ' + cell.totalArea + ' ㎡' : '无房源记录'}
                  </span>
                </button>
              );
            })}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
