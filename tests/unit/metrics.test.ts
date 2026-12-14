import { describe, expect, it } from 'vitest';
import {
  CELLS,
  DISCOUNT_TREND,
  EXPIRY_MONTHS,
  FUNNEL_STAGES,
  LEASES,
  RANKING,
  VACANCY_BINS,
  cellsForFrame,
} from '../../src/data/mock';
import {
  DISCOUNT_THRESHOLD,
  TIER_RULES,
  formatWan,
  funnelRows,
  heatmapSummary,
  monthlyExpiry,
  overThresholdPoints,
  renewalCounts,
  sortRanking,
  tierOf,
} from '../../src/lib/metrics';

describe('AC1 出租率热力图 5 档', () => {
  it('区间边界按 <60 / 60-75 / 75-85 / 85-95 / >95 归类', () => {
    expect(tierOf(59.99)).toBe(1);
    expect(tierOf(60)).toBe(2);
    expect(tierOf(74.99)).toBe(2);
    expect(tierOf(75)).toBe(3);
    expect(tierOf(84.99)).toBe(3);
    expect(tierOf(85)).toBe(4);
    expect(tierOf(95)).toBe(4);
    expect(tierOf(95.01)).toBe(5);
    expect(tierOf(null)).toBeNull();
  });

  it('图例固定 5 档且文案与需求一致', () => {
    expect(TIER_RULES).toHaveLength(5);
    expect(TIER_RULES.map((rule) => rule.label)).toEqual(['低于 60%', '60%-75%', '75%-85%', '85%-95%', '高于 95%']);
  });

  it('样例数据每一档至少出现 1 个格子，且合计等于在册格子数', () => {
    const summary = heatmapSummary(CELLS);
    expect(summary.recordedCount).toBe(22);
    expect(summary.unrecordedCount).toBe(2);
    for (const tier of [1, 2, 3, 4, 5] as const) {
      expect(summary.tierCounts[tier]).toBeGreaterThanOrEqual(1);
    }
    expect(summary.tiersPresent).toHaveLength(5);
    const sum = [1, 2, 3, 4, 5].reduce((acc, tier) => acc + summary.tierCounts[tier as 1], 0);
    expect(sum).toBe(summary.recordedCount);
    expect(sum + summary.unrecordedCount).toBe(summary.cells);
  });

  it('灰格画板把 F5 整层变为未录入，且不进入任何档位', () => {
    const framed = cellsForFrame('F5');
    const summary = heatmapSummary(framed);
    expect(summary.unrecordedCount).toBe(6);
    expect(framed.filter((cell) => cell.floor === 'F5').every((cell) => !cell.recorded)).toBe(true);
  });

  it('每个已录入区域的房间在租面积等于该区域已租面积', () => {
    for (const cell of CELLS.filter((item) => item.recorded)) {
      const roomTotal = cell.rooms.reduce((sum, room) => sum + room.area, 0);
      const leased = cell.rooms.filter((room) => room.status === '在租').reduce((sum, room) => sum + room.area, 0);
      expect(roomTotal).toBe(cell.totalArea);
      expect(leased).toBe(cell.leasedArea);
      expect(cell.rooms.length).toBeGreaterThanOrEqual(2);
    }
    expect(CELLS.filter((cell) => !cell.recorded).every((cell) => cell.rooms.length === 0)).toBe(true);
  });
});

describe('AC2 平均折扣率阈值 12%', () => {
  it('阈值常量为 12，超阈值数据点被标红', () => {
    expect(DISCOUNT_THRESHOLD).toBe(12);
    const flagged = overThresholdPoints(DISCOUNT_TREND);
    expect(flagged).toHaveLength(5);
    expect(flagged.map((index) => DISCOUNT_TREND[index].month)).toEqual(['2027-03', '2027-04', '2027-06', '2027-09', '2027-10']);
    expect(flagged.every((index) => DISCOUNT_TREND[index].value > 12)).toBe(true);
    expect(DISCOUNT_TREND.filter((point) => point.value <= 12)).toHaveLength(7);
  });

  it('趋势数据覆盖 12 个月且与到期月份对齐', () => {
    expect(DISCOUNT_TREND).toHaveLength(12);
    expect(DISCOUNT_TREND.map((point) => point.month)).toEqual(EXPIRY_MONTHS);
  });
});

describe('AC3 到期分布与下钻清单', () => {
  it('未来 12 个月每月都有到期面积与企业数', () => {
    const buckets = monthlyExpiry(LEASES, EXPIRY_MONTHS);
    expect(buckets).toHaveLength(12);
    expect(buckets.every((bucket) => bucket.area > 0 && bucket.enterprises === 4)).toBe(true);
    const total = buckets.reduce((sum, bucket) => sum + bucket.area, 0);
    expect(total).toBe(14790);
  });

  it('续约意向覆盖高 / 中 / 低 / 未知四档，且每月各 1 家', () => {
    expect(renewalCounts(LEASES)).toEqual({ 高: 12, 中: 12, 低: 12, 未知: 12 });
    for (const month of EXPIRY_MONTHS) {
      expect(renewalCounts(LEASES.filter((lease) => lease.month === month))).toEqual({ 高: 1, 中: 1, 低: 1, 未知: 1 });
    }
  });

  it('下钻清单字段完整：企业名称、面积、到期日、续约意向', () => {
    const march = LEASES.filter((lease) => lease.month === '2027-03');
    expect(march).toHaveLength(4);
    for (const lease of march) {
      expect(lease.company.length).toBeGreaterThan(1);
      expect(lease.area).toBeGreaterThan(0);
      expect(lease.expiryDate).toMatch(/^2027-03-\d{2}$/);
      expect(['高', '中', '低', '未知']).toContain(lease.intent);
    }
  });
});

describe('AC4 状态画板的数据前置条件', () => {
  it('漏斗六层逐层递减并给出转化率', () => {
    const rows = funnelRows(FUNNEL_STAGES);
    expect(rows).toHaveLength(6);
    expect(rows.map((row) => row.label)).toEqual(['线索', '有效线索', '已联系', '已带看', '报价中', '已签约']);
    expect(rows[0].vsPrev).toBeNull();
    expect(rows[rows.length - 1].vsFirst).toBeCloseTo((96 / 1280) * 100, 6);
    for (let index = 1; index < rows.length; index += 1) {
      expect(rows[index].count).toBeLessThan(rows[index - 1].count);
      expect(rows[index].vsPrev).toBeGreaterThan(0);
    }
  });

  it('空置时长三档合计为 29 间', () => {
    expect(VACANCY_BINS.map((bin) => bin.label)).toEqual(['空置 30 天内', '空置 30-90 天', '空置 90 天以上']);
    expect(VACANCY_BINS.reduce((sum, bin) => sum + bin.rooms, 0)).toBe(29);
  });
});

describe('排行与口径', () => {
  it('默认按签约面积降序，切换维度后顺序变化', () => {
    const byArea = sortRanking(RANKING, 'area', 'desc');
    expect(byArea[0].id).toBe('S-01');
    const byDiscount = sortRanking(RANKING, 'discount', 'desc');
    expect(byDiscount[0].id).toBe('S-09');
    expect(sortRanking(RANKING, 'discount', 'asc')[0].id).toBe('S-01');
    const byAmount = sortRanking(RANKING, 'amount', 'desc');
    expect(byAmount[0].id).toBe('S-02');
    expect(byAmount).toHaveLength(10);
  });

  it('金额以分存储并按万元展示', () => {
    expect(formatWan(1186200000)).toBe('1186.2');
    expect(formatWan(447100000)).toBe('447.1');
    expect(Number.isInteger(RANKING[0].amount)).toBe(true);
  });

  it('排行签约面积合计不超过整体已租面积', () => {
    const totalRankArea = RANKING.reduce((sum, row) => sum + row.area, 0);
    const leasedArea = CELLS.reduce((sum, cell) => sum + cell.leasedArea, 0);
    expect(totalRankArea).toBe(15480);
    expect(totalRankArea).toBeLessThan(leasedArea);
  });
});
