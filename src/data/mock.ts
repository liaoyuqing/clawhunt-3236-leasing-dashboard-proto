import type { HeatCellLike, RankRow, RenewalIntent, TrendPoint } from '../lib/metrics';

export interface Room {
  id: string;
  label: string;
  area: number;
  status: '在租' | '空置';
  vacantDays: number;
}

export interface ZoneCell extends HeatCellLike {
  totalArea: number;
  leasedArea: number;
  recorded: boolean;
  rooms: Room[];
}

export const FLOORS = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6'];
export const ZONES = ['A', 'B', 'C', 'D'];

/** Fictional occupancy rates per floor/zone; null means the zone has no room records yet. */
const RATE_TABLE: Record<string, (number | null)[]> = {
  F1: [97.2, 91.0, 88.4, 82.0],
  F2: [78.5, 72.0, 66.5, null],
  F3: [95.8, 86.3, 64.0, 58.4],
  F4: [89.6, 80.2, 55.0, 71.4],
  F5: [62.3, 96.4, 84.9, 74.1],
  F6: [49.6, 59.0, 92.7, null],
};

/**
 * Rooms are derived so that leased room area always equals the zone's leased area:
 * the leased part and the vacant part are each split in two (one room when the part is tiny).
 */
function buildRooms(cellId: string, totalArea: number, leasedArea: number, index: number): Room[] {
  const vacantArea = totalArea - leasedArea;
  const parts: Array<{ area: number; status: '在租' | '空置' }> = [];
  if (leasedArea > 0) {
    if (leasedArea >= 100) {
      const first = Math.round(leasedArea * 0.55);
      parts.push({ area: first, status: '在租' }, { area: leasedArea - first, status: '在租' });
    } else {
      parts.push({ area: leasedArea, status: '在租' });
    }
  }
  if (vacantArea > 0) {
    if (vacantArea >= 100) {
      const first = Math.round(vacantArea * 0.6);
      parts.push({ area: first, status: '空置' }, { area: vacantArea - first, status: '空置' });
    } else {
      parts.push({ area: vacantArea, status: '空置' });
    }
  }
  return parts.map((part, roomIndex) => ({
    id: cellId + '-R' + (roomIndex + 1),
    label: cellId + '-' + String(101 + roomIndex),
    area: part.area,
    status: part.status,
    vacantDays: part.status === '在租' ? 0 : (index * 13 + roomIndex * 29) % 160 + 5,
  }));
}

export const CELLS: ZoneCell[] = FLOORS.flatMap((floor, floorIndex) =>
  ZONES.map((zone, zoneIndex) => {
    const id = floor + '-' + zone;
    const rate = RATE_TABLE[floor][zoneIndex];
    const totalArea = 1200;
    const leasedArea = rate === null ? 0 : Math.round((totalArea * rate) / 100);
    const recorded = rate !== null;
    return {
      id,
      floor,
      zone,
      totalArea,
      leasedArea,
      rate,
      recorded,
      rooms: recorded ? buildRooms(id, totalArea, leasedArea, floorIndex * 4 + zoneIndex) : [],
    } satisfies ZoneCell;
  })
);

/** Frame "unrecorded" hides the whole F5 floor to show how a missing floor is rendered. */
export function cellsForFrame(unrecordedFloor: string | null): ZoneCell[] {
  if (!unrecordedFloor) return CELLS;
  return CELLS.map((cell) =>
    cell.floor === unrecordedFloor
      ? { ...cell, rate: null, recorded: false, leasedArea: 0, rooms: [] }
      : cell
  );
}

export const FUNNEL_STAGES = [
  { key: 'lead', label: '线索', count: 1280 },
  { key: 'valid', label: '有效线索', count: 862 },
  { key: 'contacted', label: '已联系', count: 641 },
  { key: 'visited', label: '已带看', count: 388 },
  { key: 'quoted', label: '报价中', count: 217 },
  { key: 'signed', label: '已签约', count: 96 },
];

export interface TrendPointWithNote extends TrendPoint {
  note: string;
}

export const DISCOUNT_TREND: TrendPointWithNote[] = [
  { month: '2026-12', value: 9.6, note: '年末冲量' },
  { month: '2027-01', value: 10.3, note: '淡季' },
  { month: '2027-02', value: 11.2, note: '春节后补位' },
  { month: '2027-03', value: 12.7, note: '新增竞争楼层' },
  { month: '2027-04', value: 13.5, note: '集中去化' },
  { month: '2027-05', value: 11.8, note: '价格回收' },
  { month: '2027-06', value: 12.9, note: '半年冲刺' },
  { month: '2027-07', value: 10.6, note: '暑期淡季' },
  { month: '2027-08', value: 11.4, note: '学生客群' },
  { month: '2027-09', value: 13.7, note: '大面积让价' },
  { month: '2027-10', value: 12.3, note: '续约议价' },
  { month: '2027-11', value: 10.2, note: '预算收紧' },
];

export const EXPIRY_MONTHS = DISCOUNT_TREND.map((point) => point.month);

export interface Lease {
  id: string;
  company: string;
  area: number;
  month: string;
  expiryDate: string;
  intent: RenewalIntent;
}

const COMPANIES = [
  '启元科技', '南屿物流', '恒晟贸易', '青禾生物',
  '澜图数据', '元朔咨询', '长风能源', '格物智造',
  '云帆传媒', '星辰医疗', '沐光设计', '天工材料',
  '灵犀软件', '远川教育', '石涧环保', '微澜金融',
  '松泽汽配', '北辰文旅', '云栖互联', '拓维电子',
  '澄明检测', '蓝岸餐饮', '恒屹地产', '知远律所',
  '光合农业', '桥见咨询', '汇川精密', '东篱园艺',
  '石桥仓储', '温言心理', '星芒影视', '长庚药业',
  '白鹭会展', '元辰证券', '千帆航运', '霖泽水务',
  '拾光文创', '壹方人力', '万壑建筑', '秋水印务',
  '山隐酒店', '沐阳新材', '五岳测绘', '静水资管',
  '鹿鸣幼教', '岸线科技', '南枝服饰', '湖山康养',
];

const MONTH_AREAS: number[][] = [
  [320, 260, 410, 180],
  [540, 310, 290, 240],
  [280, 190, 360, 150],
  [610, 420, 380, 260],
  [450, 330, 270, 210],
  [390, 280, 310, 190],
  [520, 360, 440, 230],
  [330, 240, 280, 160],
  [480, 350, 320, 220],
  [410, 300, 260, 180],
  [360, 250, 300, 170],
  [300, 220, 340, 140],
];

const INTENTS: RenewalIntent[] = ['高', '中', '低', '未知'];
const EXPIRY_DAYS = [8, 15, 22, 28];

export const LEASES: Lease[] = EXPIRY_MONTHS.flatMap((month, monthIndex) =>
  MONTH_AREAS[monthIndex].map((area, index) => {
    const seq = monthIndex * 4 + index;
    return {
      id: 'L-' + String(seq + 1).padStart(3, '0'),
      company: COMPANIES[seq],
      area,
      month,
      expiryDate: month + '-' + String(EXPIRY_DAYS[index]).padStart(2, '0'),
      intent: INTENTS[index],
    } satisfies Lease;
  })
);

/** Amount is stored in cents: 1 万元 = 1,000,000 分. Signed area stays below the total leased area. */
export const RANKING: RankRow[] = [
  { id: 'S-01', name: '北辰', area: 2280, amount: 1024800000, discount: 8.6 },
  { id: 'S-02', name: '云栖', area: 2050, amount: 1186200000, discount: 9.2 },
  { id: 'S-03', name: '松间', area: 1860, amount: 905400000, discount: 10.4 },
  { id: 'S-04', name: '望舒', area: 1690, amount: 968500000, discount: 9.8 },
  { id: 'S-05', name: '清和', area: 1540, amount: 733200000, discount: 11.6 },
  { id: 'S-06', name: '知白', area: 1420, amount: 812600000, discount: 10.9 },
  { id: 'S-07', name: '未名', area: 1320, amount: 604800000, discount: 12.4 },
  { id: 'S-08', name: '长川', area: 1210, amount: 655300000, discount: 11.2 },
  { id: 'S-09', name: '星野', area: 1110, amount: 528400000, discount: 13.1 },
  { id: 'S-10', name: '时雨', area: 1000, amount: 447100000, discount: 12.8 },
];

export const VACANCY_BINS = [
  { key: 'lt30', label: '空置 30 天内', rooms: 14, area: 3120 },
  { key: '30to90', label: '空置 30-90 天', rooms: 9, area: 1980 },
  { key: 'gt90', label: '空置 90 天以上', rooms: 6, area: 1420 },
];
