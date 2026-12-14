import { useState } from 'react';
import { Radio, Table, Tag } from 'tdesign-react';
import type { PrimaryTableCol } from 'tdesign-react';
import type { RankKey, RankRow, SortDirection } from '../lib/metrics';
import { DISCOUNT_THRESHOLD, formatWan, sortRanking } from '../lib/metrics';

interface RankTableProps {
  rows: RankRow[];
}

type Row = RankRow & { rank: number };

export default function RankTable({ rows }: RankTableProps) {
  const [sortKey, setSortKey] = useState<RankKey>('area');
  const [direction, setDirection] = useState<SortDirection>('desc');
  const sorted: Row[] = sortRanking(rows, sortKey, direction).map((row, index) => ({ ...row, rank: index + 1 }));

  const columns: PrimaryTableCol<Row>[] = [
    { colKey: 'rank', title: '排名', width: 72, align: 'center' },
    {
      colKey: 'name',
      title: '业务员',
      width: 150,
      cell: ({ row }) => (
        <span className="rank-name">
          {row.name}
          <em>{row.id}</em>
        </span>
      ),
    },
    { colKey: 'area', title: '签约面积（㎡）', align: 'right' },
    {
      colKey: 'amount',
      title: '签约金额（万元）',
      align: 'right',
      cell: ({ row }) => <span className="num">{formatWan(row.amount)}</span>,
    },
    {
      colKey: 'discount',
      title: '平均成交折扣率',
      align: 'right',
      cell: ({ row }) => (
        <span className="num">
          {row.discount.toFixed(1)}%
          {row.discount > DISCOUNT_THRESHOLD ? <Tag theme="danger" variant="light" size="small">超阈值</Tag> : null}
        </span>
      ),
    },
  ];

  return (
    <div className="rank" data-testid="rank-widget" data-sort-key={sortKey} data-sort-direction={direction}>
      <div className="rank-toolbar">
        <span className="toolbar-label">排序维度</span>
        <Radio.Group
          value={sortKey}
          size="small"
          variant="default-filled"
          onChange={(value) => setSortKey(value as RankKey)}
          options={[
            { label: '签约面积', value: 'area' },
            { label: '签约金额', value: 'amount' },
            { label: '平均折扣率', value: 'discount' },
          ]}
        />
        <Radio.Group
          value={direction}
          size="small"
          variant="default-filled"
          onChange={(value) => setDirection(value as SortDirection)}
          options={[
            { label: '降序', value: 'desc' },
            { label: '升序', value: 'asc' },
          ]}
        />
      </div>
      <Table rowKey="id" data={sorted} columns={columns} size="small" hover stripe />
      <p className="chart-note">展示签约面积前 10 名；排序维度切换后按新维度重排，跨阈值折扣以红色标签提示。</p>
    </div>
  );
}
