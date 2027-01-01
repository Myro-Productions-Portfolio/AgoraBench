import type { LawRow } from '@shared/lawsQuery';

export function relTime(iso: string, now: number | Date = Date.now()): string {
  const nowMs = typeof now === 'number' ? now : now.getTime();
  const m = Math.max(0, Math.round((nowMs - new Date(iso).getTime()) / 60_000));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  return `${Math.round(m / 1440)}d ago`;
}

function trimZeros(s: string): string {
  return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
}

export function money(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e9) return `$${trimZeros((a / 1e9).toFixed(2))}B`;
  if (a >= 1e6) return `$${trimZeros((a / 1e6).toFixed(1))}M`;
  return `$${Math.round(a).toLocaleString('en-US')}`;
}

type FiscalFields = Pick<LawRow, 'fiscalKind' | 'fiscalAmount' | 'fiscalTaxDelta'>;

export function fiscalEffect(row: FiscalFields): string {
  const k = row.fiscalKind;
  if (!k) return 'None';
  const amount = row.fiscalAmount === null ? '' : `${money(row.fiscalAmount)} `;
  switch (k) {
    case 'tax_change': {
      const d = row.fiscalTaxDelta ?? 0;
      return `Tax ${d > 0 ? '+' : '−'}${Math.abs(d)} pts`;
    }
    case 'spend_once':
      return `${amount}once`;
    case 'spend_recurring':
      return `${amount}recurring`;
    case 'mandatory':
      return `${amount}mandatory`;
    default:
      return k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
  }
}
