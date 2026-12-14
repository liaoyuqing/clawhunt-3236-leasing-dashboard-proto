import { Alert, Button, Empty, Skeleton } from 'tdesign-react';
import type { ZoneCell } from '../data/mock';
import { cellsForFrame } from '../data/mock';
import { heatmapSummary } from '../lib/metrics';
import Heatmap from './Heatmap';

function Artboard(props: { id: string; code: string; title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="artboard" data-testid={'artboard-' + props.id} aria-label={'画板 ' + props.code + ' ' + props.title}>
      <header className="artboard-head">
        <span className="artboard-tag">{props.code}</span>
        <div>
          <h2>{props.title}</h2>
          <p className="artboard-note">{props.note}</p>
        </div>
      </header>
      <div className="artboard-body">{props.children}</div>
    </section>
  );
}

const EMPTY_WIDGETS = [
  { key: 'funnel', title: '招商漏斗', hint: '无签约数据时不计算阶段转化' },
  { key: 'expiry', title: '租约到期分布', hint: '无签约数据时 12 个月均为 0' },
  { key: 'rank', title: '业务员排行', hint: '无签约数据时不生成排名' },
];

export default function StateBoards() {
  const cells: ZoneCell[] = cellsForFrame('F5');
  const summary = heatmapSummary(cells);

  return (
    <div className="app boards-page" data-testid="state-boards">
      <header className="topbar">
        <div>
          <p className="eyebrow">管理驾驶舱 · DASH-LEASING · 状态画板</p>
          <h1>招商与出租 · 四种运行状态画板</h1>
          <p className="meta">虚构样例数据 · 与主画板同一套组件渲染，非截图拼贴</p>
        </div>
        <a className="back-link" href="./index.html">
          返回主画板
        </a>
      </header>

      <Artboard id="gray" code="S1" title="未录入房源 · 灰格" note="F5 整层未录入，四个分区均显示灰格并标注「未录入」">
        <Heatmap cells={cells} summary={summary} activeId={null} onSelect={() => undefined} />
        <p className="chart-note">灰格不计入出租率均值，也不计入空置统计；图例末项同步高亮未录入数量（{summary.unrecordedCount} 格）。</p>
      </Artboard>

      <Artboard id="empty" code="S2" title="无签约数据 · 空态" note="统计区间内无已签约记录时的空态展示与引导">
        <div className="empty-grid">
          {EMPTY_WIDGETS.map((widget) => (
            <div key={widget.key} className="empty-tile" data-testid={'empty-tile-' + widget.key}>
              <h3>{widget.title}</h3>
              <Empty description="暂无签约数据" />
              <p>{widget.hint}</p>
            </div>
          ))}
        </div>
        <p className="chart-note">空态保留模块标题与口径说明，避免驾驶舱出现无解释的空白区域。</p>
      </Artboard>

      <Artboard id="error" code="S3" title="数据加载失败 · 报错" note="聚合接口异常时的告警、错误码与重试入口">
        <div className="error-panel" data-testid="board-error">
          <Alert
            theme="error"
            title="招商与出租数据加载失败"
            message="指标聚合服务返回错误码 LB-5031（上游超时），当前展示为最后一次成功快照。"
          />
          <ul className="error-list">
            <li>检查指标聚合服务与 Redis 缓存连接状态</li>
            <li>确认统计区间参数是否超出数据保留范围</li>
            <li>重试仍失败时导出错误码 LB-5031 给平台值班</li>
          </ul>
          <Button theme="primary">重新加载</Button>
        </div>
      </Artboard>

      <Artboard id="loading" code="S4" title="数据加载中 · 骨架" note="首屏请求未返回时的骨架屏与状态文案">
        <div className="skeleton-grid" data-testid="board-loading">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="skeleton-tile">
              <Skeleton rowCol={[1, 2, 2]} animation="gradient" />
            </div>
          ))}
        </div>
        <p className="chart-note">骨架屏高度与真实卡片一致，避免数据到达时页面跳动。</p>
      </Artboard>
    </div>
  );
}
