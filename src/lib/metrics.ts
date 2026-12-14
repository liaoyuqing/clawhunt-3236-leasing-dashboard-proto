export const DISCOUNT_THRESHOLD = 12;

export type Tier = 1 | 2 | 3 | 4 | 5;

export interface TierRule {
  tier: Tier;
  label: string;
  min: number;
  max: number;
  note: string;
}

/** Ranges follow the order brief: <60 / 60-75 / 75-85 / 85-95 / >95 (lower bound inclusive). */
export const TIER_RULES: TierRule[] = [
  { tier: 1, label: '低于 60%', min: 0, max: 60, note: '低出租率' },
  { tier: 2, label: '60%-75%', min: 60, max: 75, note: '偏低' },
  { tier: 3, label: '75%-85%', min: 75, max: 85, note: '健康' },
  { tier: 4, label: '85%-95%', min: 85, max: 95.0001, note: '良好' },
  { tier: 5, label: '高于 95%', min: 95.0001, max: 100.0001, note: '饱和' },
];

export function tierOf(rate: number | null): Tier | null {
  if (rate === null || Number.isNaN(rate)) return null;
  if (rate < 60) return 1;
  if (rate < 75) return 2;
  if (rate < 85) return 3;
  if (rate <= 95) return 4;
  return 5;
}

export interface HeatCellLike {
  id: string;
  floor: string;
  zone: string;
  rate: number | null;
}

export interface HeatmapSummary {
  tierCounts: Record<Tier, number>;
  unrecordedCount: number;
  recordedCount: number;
  cells: number;
  tiersPresent: Tier[];
}

export function heatmapSummary(cells: HeatCellLike[]): HeatmapSummary {
  const tierCounts: Record<Tier, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let unrecordedCount = 0;
  for (const cell of cells) {
    const tier = tierOf(cell.rate);
    if (tier === null) unrecordedCount += 1;
    else tierCounts[tier] += 1;
  }
  const tiersPresent = ([1, 2, 3, 4, 5] as Tier[]).filter((t) => tierCounts[t] > 0);
  return {
    tierCounts,
    unrecordedCount,
    recordedCount: cells.length - unrecordedCount,
    cells: cells.length,
    tiersPresent,
  };
}

export interface TrendPoint {
  month: string;
  value: number;
}

export function overThresholdPoints(points: TrendPoint[], threshold: number = DISCOUNT_THRESHOLD): number[] {
  return points.reduce<number[]>((acc, point, index) => {
    if (point.value > threshold) acc.push(index);
    return acc;
  }, []);
}

export interface FunnelStage {
  key: string;
  label: string;
  count: number;
}

export interface FunnelRow extends FunnelStage {
  vsPrev: number | null;
  vsFirst: number;
}

export function funnelRows(stages: FunnelStage[]): FunnelRow[] {
  const first = stages[0]?.count ?? 0;
  return stages.map((stage, index) => ({
    ...stage,
    vsPrev: index === 0 || stages[index - 1].count === 0 ? null : (stage.count / stages[index - 1].count) * 100,
    vsFirst: first === 0 ? 0 : (stage.count / first) * 100,
  }));
}

export type RankKey = 'area' | 'amount' | 'discount';
export type SortDirection = 'desc' | 'asc';

export interface RankRow {
  id: string;
  name: string;
  area: number;
  amount: number;
  discount: number;
}

export function sortRanking(rows: RankRow[], key: RankKey, direction: SortDirection): RankRow[] {
  const factor = direction === 'desc' ? -1 : 1;
  return rows
    .slice()
    .sort((a, b) => {
      const delta = (a[key] - b[key]) * factor;
      return delta !== 0 ? delta : a.id.localeCompare(b.id);
    });
}

export type RenewalIntent = '高' | '中' | '低' | '未知';
export const RENEWAL_INTENTS: RenewalIntent[] = ['高', '中', '低', '未知'];

export interface LeaseLike {
  month: string;
  area: number;
  intent: RenewalIntent;
}

export interface MonthBucket {
  month: string;
  area: number;
  enterprises: number;
}

export function monthlyExpiry(leases: LeaseLike[], months: string[]): MonthBucket[] {
  return months.map((month) => {
    const rows = leases.filter((lease) => lease.month === month);
    return {
      month,
      area: rows.reduce((sum, row) => sum + row.area, 0),
      enterprises: rows.length,
    };
  });
}

export function renewalCounts(leases: LeaseLike[]): Record<RenewalIntent, number> {
  const counts: Record<RenewalIntent, number> = { 高: 0, 中: 0, 低: 0, 未知: 0 };
  for (const lease of leases) counts[lease.intent] += 1;
  return counts;
}

export function formatWan(cents: number): string {
  return (cents / 1000000).toFixed(1);
}

export function formatPct(value: number, digits = 1): string {
  return value.toFixed(digits) + '%';
}
