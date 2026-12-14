import { Dialog, Tag } from 'tdesign-react';
import type { Lease } from '../data/mock';
import type { MonthBucket, RenewalIntent } from '../lib/metrics';
import { RENEWAL_INTENTS } from '../lib/metrics';
import { intentTheme } from '../lib/view';

interface ExpiryDialogProps {
  month: string | null;
  bucket: MonthBucket | null;
  leases: Lease[];
  counts: Record<RenewalIntent, number>;
  onClose: () => void;
}

export default function ExpiryDialog({ month, bucket, leases, counts, onClose }: ExpiryDialogProps) {
  const open = month !== null;
  return (
    <Dialog
      visible={open}
      onClose={onClose}
      width={880}
      header={month ? month + ' 到期企业清单' : '到期企业清单'}
      footer={null}
    >
      <div className="expiry-dialog" data-testid="expiry-dialog">
        <div className="dialog-summary">
          <div>
            <span>到期面积</span>
            <b>{bucket ? bucket.area : 0} ㎡</b>
          </div>
          <div>
            <span>企业数</span>
            <b>{bucket ? bucket.enterprises : 0} 家</b>
          </div>
          <div>
            <span>续约意向档位</span>
            <b>{RENEWAL_INTENTS.length} 档</b>
          </div>
        </div>
        <ul className="intent-chips" data-testid="intent-chips">
          {RENEWAL_INTENTS.map((intent) => (
            <li key={intent} data-testid={'intent-' + intent} data-intent={intent}>
              <Tag theme={intentTheme(intent)} variant="light" size="small">
                续约意向 {intent}
              </Tag>
              <b>{counts[intent]}</b> 家
            </li>
          ))}
        </ul>
        <table className="dialog-table" data-testid="expiry-table">
          <thead>
            <tr>
              <th>企业名称</th>
              <th className="ta-r">面积（㎡）</th>
              <th>到期日</th>
              <th>续约意向</th>
            </tr>
          </thead>
          <tbody>
            {leases
              .slice()
              .sort((left, right) => right.area - left.area)
              .map((lease) => (
                <tr key={lease.id} data-testid={'lease-' + lease.id}>
                  <td>{lease.company}</td>
                  <td className="ta-r">{lease.area}</td>
                  <td>{lease.expiryDate}</td>
                  <td>
                    <Tag theme={intentTheme(lease.intent)} variant="light" size="small">
                      {lease.intent}
                    </Tag>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        <p className="chart-note">
          企业名称为虚构样例；续约意向分高 / 中 / 低 / 未知四档，未知表示业务员尚未回访。
        </p>
      </div>
    </Dialog>
  );
}
