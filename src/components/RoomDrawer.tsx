import { Drawer, Empty, Table, Tag } from 'tdesign-react';
import type { ZoneCell } from '../data/mock';
import { heatRateText } from '../lib/view';

interface RoomDrawerProps {
  cell: ZoneCell | null;
  onClose: () => void;
}

export default function RoomDrawer({ cell, onClose }: RoomDrawerProps) {
  const open = cell !== null;
  return (
    <Drawer
      visible={open}
      onClose={onClose}
      placement="right"
      size="520px"
      header={cell ? cell.floor + ' 分区' + cell.zone + ' · 房源列表' : '房源列表'}
      footer={null}
    >
      {cell ? (
        <div className="drawer-body" data-testid="room-drawer">
          <div className="drawer-meta">
            <div>
              <span>出租率</span>
              <b data-testid="drawer-rate">{heatRateText(cell.rate)}</b>
            </div>
            <div>
              <span>已租 / 总面积</span>
              <b>
                {cell.leasedArea} / {cell.totalArea} ㎡
              </b>
            </div>
            <div>
              <span>房源数</span>
              <b>{cell.rooms.length} 间</b>
            </div>
          </div>
          {cell.rooms.length === 0 ? (
            <Empty description="该区域尚未录入房源，热力图以灰格标注「未录入」" />
          ) : (
            <Table
              rowKey="id"
              size="small"
              data={cell.rooms}
              columns={[
                { colKey: 'label', title: '房间号', width: 128 },
                { colKey: 'area', title: '面积（㎡）', align: 'right', width: 96 },
                {
                  colKey: 'status',
                  title: '状态',
                  width: 84,
                  cell: ({ row }) => (
                    <Tag theme={row.status === '在租' ? 'success' : 'warning'} variant="light" size="small">
                      {row.status}
                    </Tag>
                  ),
                },
                { colKey: 'vacantDays', title: '空置天数', align: 'right', width: 92 },
              ]}
            />
          )}
          <p className="chart-note">面积拆分为样例口径，用于演示区域浮层；未录入区域不参与出租率均值。</p>
        </div>
      ) : null}
    </Drawer>
  );
}
