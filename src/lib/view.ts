import type { RenewalIntent } from './metrics';
import { RENEWAL_INTENTS } from './metrics';

export function heatRateText(rate: number | null): string {
  return rate === null ? '未录入' : rate.toFixed(1) + '%';
}

export function intentTheme(intent: RenewalIntent): 'success' | 'primary' | 'warning' | 'default' {
  if (intent === '高') return 'success';
  if (intent === '中') return 'primary';
  if (intent === '低') return 'warning';
  return 'default';
}

export function intentOrder(intent: RenewalIntent): number {
  return RENEWAL_INTENTS.indexOf(intent);
}
