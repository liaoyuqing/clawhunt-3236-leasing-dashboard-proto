import { useMemo, useState } from 'react';
import { Alert, Button, Card, Empty, Skeleton, Tag } from 'tdesign-react';
import {
  DISCOUNT_TREND,
  EXPIRY_MONTHS,
  FUNNEL_STAGES,
  LEASES,
  RANKING,
  VACANCY_BINS,
  cellsForFrame,
} from './data/mock';
import type { ZoneCell } from './data/mock';
import {
  DISCOUNT_THRESHOLD,
  funnelRows,
  heatmapSummary,
  monthlyExpiry,
  renewalCounts,
} from './lib/metrics';
import Heatmap from './components/Heatmap';
import Funnel from './components/Funnel';
import ExpiryChart from './components/ExpiryChart';
import DiscountTrend from './components/DiscountTrend';
import VacancyChart from './components/VacancyChart';
import RankTable from './components/RankTable';
import RoomDrawer from './components/RoomDrawer';
import ExpiryDialog from './components/ExpiryDialog';
import StateBoards from './components/StateBoards';

type Frame = 'normal' | 'loading' | 'empty' | 'error' | 'unrecorded';

const FRAMES: Array<{ key: Frame; label: string }> = [
  { key: 'normal', label: '正常' },
  { key: 'loading', label: '加载' },
  { key: 'empty', label: '空态' },
  { key: 'error', label: '报错' },
  { key: 'unrecorded', label: '灰格' },
];

function frameFromUrl(): Frame {
  const value = new URLSearchParams(window.location.search).get('frame');
  const match = FRAMES.find((frame) => frame.key === value);
  return match ? match.key : 'normal';
}

function Kpi(props: { label: string; value: string; hint: string; testId: string }) {
  return (
    <div className="kpi" data-testid={props.testId}>
      <span className="kpi-label">{props.label}</span>
      <strong className="kpi-value">{props.value}</strong>
      <span className="kpi-hint">{props.hint}</span>
    </div>
  );
}

export default function App() {
  const view = new URLSearchParams(window.location.search).get('view');
  if (view === 'boards') return <StateBoards />;
  return <Dashboard />;
}

function Dashboard() {
  const [frame, setFrame] = useState<Frame>(frameFromUrl);
  const [activeCell, setActiveCell] = useState<ZoneCell | null>(null);
  const [expiryMonth, setExpiryMonth] = useState<string | null>(null);

  const cells = useMemo(() => cellsForFrame(frame === 'unrecorded' ? 'F5' : null), [frame]);
  const summary = useMemo(() => heatmapSummary(cells), [cells]);
  const funnel = useMemo(() => funnelRows(FUNNEL_STAGES), []);
  const buckets = useMemo(() => monthlyExpiry(LEASES, EXPIRY_MONTHS), []);
  const selectedBucket = buckets.find((bucket) => bucket.month === expiryMonth) ?? null;
  const selectedLeases = useMemo(
    () => LEASES.filter((lease) => lease.month === expiryMonth),
    [expiryMonth]
  );
  const selectedCounts = useMemo(() => renewalCounts(selectedLeases), [selectedLeases]);

  const recordedCells = cells.filter((cell) => cell.recorded);
  const recordedArea = recordedCells.reduce((sum, cell) => sum + cell.totalArea, 0);
  const leasedArea = recordedCells.reduce((sum, cell) => sum + cell.leasedArea, 0);
  const overallRate = recordedArea === 0 ? 0 : (leasedArea / recordedArea) * 100;
  const avgDiscount =
    DISCOUNT_TREND.reduce((sum, point) => sum + point.value, 0) / DISCOUNT_TREND.length;
  const expiringArea = buckets.reduce((sum, bucket) => sum + bucket.area, 0);
  const vacantRooms = VACANCY_BINS.reduce((sum, bin) => sum + bin.rooms, 0);

  return (
    <div className="app" data-frame={frame} data-testid="dashboard">
      <header className="topbar">
        <div>
          <p className="eyebrow">管理驾驶舱 · DASH-LEASING</p>
          <h1>招商与出租</h1>
          <p className="meta">
            统计区间 {EXPIRY_MONTHS[0]} 至 {EXPIRY_MONTHS[EXPIRY_MONTHS.length - 1]} · 面积单位 ㎡ · 金额单位 万元 ·
            全部为虚构样例数据
          </p>
        </div>
        <div className="frame-switch" role="group" aria-label="原型状态切换">
          <span className="frame-switch-label">原型状态</span>
          {FRAMES.map((item) => (
            <button
              key={item.key}
              type="button"
              className={frame === item.key ? 'seg is-active' : 'seg'}
              data-testid={'frame-' + item.key}
              aria-pressed={frame === item.key}
              onClick={() => setFrame(item.key)}
            >
              {item.label}
            </button>
          ))}
          <a className="boards-link" href="?view=boards">
            状态画板
          </a>
        </div>
      </header>

      {frame === 'unrecorded' ? (
        <Alert
          className="frame-banner"
          theme="warning"
          message={'F5 整层尚未录入房源：热力图以灰格呈现并标注「未录入」，该层不计入出租率均值。'}
          data-testid="unrecorded-banner"
        />
      ) : null}

      {frame === 'loading' ? (
        <section className="state-panel" data-testid="loading-state" aria-busy="true">
          <p className="state-title">正在加载招商与出租指标…</p>
          <div className="skeleton-grid">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="skeleton-tile">
                <Skeleton rowCol={[2, 3, 3, 2]} animation="gradient" />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {frame === 'empty' ? (
        <section className="state-panel" data-testid="empty-state">
          <Empty description="暂无签约数据" />
          <p className="state-title">当前统计区间内没有已签约记录</p>
          <p className="state-desc">
            漏斗、到期分布、折扣趋势与业务员排行暂不展示；同步合同数据或调整统计区间后自动恢复。
          </p>
          <div className="state-actions">
            <Button theme="primary" onClick={() => setFrame('normal')}>
              重新同步数据
            </Button>
            <Button variant="outline" onClick={() => setFrame('normal')}>
              返回样例数据
            </Button>
          </div>
        </section>
      ) : null}

      {frame === 'error' ? (
        <section className="state-panel" data-testid="error-state">
          <Alert
            theme="error"
            title="招商与出租数据加载失败"
            message="指标聚合服务返回错误码 LB-5031（上游超时），当前页面未渲染任何估算值。"
          />
          <ul className="error-list">
            <li>检查指标聚合服务、Redis 缓存与数据库连接</li>
            <li>确认统计区间参数是否超出数据保留范围</li>
            <li>重试仍失败时记录错误码 LB-5031 并联系平台值班</li>
          </ul>
          <div className="state-actions">
            <Button theme="primary" onClick={() => setFrame('normal')}>
              重新加载
            </Button>
          </div>
        </section>
      ) : null}

      {frame === 'normal' || frame === 'unrecorded' ? (
        <main className="content">
          <section className="kpi-row">
            <Kpi testId="kpi-rate" label="整体出租率" value={overallRate.toFixed(1) + '%'} hint={'已租 ' + leasedArea + ' ㎡ / 在册 ' + recordedArea + ' ㎡'} />
            <Kpi testId="kpi-discount" label="平均成交折扣率" value={avgDiscount.toFixed(1) + '%'} hint={'虚构阈值 ' + DISCOUNT_THRESHOLD + '%，超阈值月份标红'} />
            <Kpi testId="kpi-expiry" label="未来 12 个月到期" value={expiringArea.toLocaleString('en-US') + ' ㎡'} hint={'涉及 ' + LEASES.length + ' 家企业，可下钻清单'} />
            <Kpi testId="kpi-vacancy" label="空置房源" value={vacantRooms + ' 间'} hint="按 30 天内 / 30-90 天 / 90 天以上分档" />
          </section>

          <Card
            className="panel"
            title="出租率楼层热力图"
            subtitle="楼层 × 分区，5 档着色，灰格表示未录入"
            actions={<Tag variant="light" theme="primary">{'在册 ' + recordedCells.length + ' 格 · 未录入 ' + summary.unrecordedCount + ' 格'}</Tag>}
          >
            <Heatmap cells={cells} summary={summary} activeId={activeCell ? activeCell.id : null} onSelect={setActiveCell} />
          </Card>

          <div className="grid-2">
            <Card className="panel" title="招商漏斗" subtitle="线索到签约 6 层转化">
              <Funnel rows={funnel} />
            </Card>
            <Card className="panel" title="租约到期分布" subtitle="未来 12 个月每月到期面积与企业数">
              <ExpiryChart buckets={buckets} selected={expiryMonth} onSelect={setExpiryMonth} />
            </Card>
          </div>

          <div className="grid-2">
            <Card className="panel" title="平均折扣率趋势" subtitle={'超过虚构阈值 ' + DISCOUNT_THRESHOLD + '% 的数据点标红'}>
              <DiscountTrend points={DISCOUNT_TREND} months={EXPIRY_MONTHS} />
            </Card>
            <Card className="panel" title="空置时长分布" subtitle="按空置天数分三档">
              <VacancyChart bins={VACANCY_BINS} />
            </Card>
          </div>

          <Card className="panel" title="业务员排行 TOP 10" subtitle="签约面积 / 签约金额 / 平均成交折扣率">
            <RankTable rows={RANKING} />
          </Card>
        </main>
      ) : null}

      <RoomDrawer cell={activeCell} onClose={() => setActiveCell(null)} />
      <ExpiryDialog
        month={expiryMonth}
        bucket={selectedBucket}
        leases={selectedLeases}
        counts={selectedCounts}
        onClose={() => setExpiryMonth(null)}
      />
    </div>
  );
}
