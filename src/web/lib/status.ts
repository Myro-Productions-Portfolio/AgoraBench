import type { LawRow } from '@shared/lawsQuery';

export type Tone = 'up' | 'down' | 'soon' | 'neutral';

export interface StatusInfo {
  label: string;
  tone: Tone;
}

export function lawStatus(row: Pick<LawRow, 'isActive' | 'reviewStatus'>): StatusInfo {
  if (row.isActive) return { label: 'In force', tone: 'up' };
  if (row.reviewStatus === 'struck_down') return { label: 'Void', tone: 'neutral' };
  return { label: 'Expired', tone: 'neutral' };
}

const REVIEW: Record<NonNullable<LawRow['reviewStatus']>, StatusInfo> = {
  upheld: { label: 'Upheld', tone: 'up' },
  struck_down: { label: 'Struck down', tone: 'down' },
  deliberating: { label: 'Deliberating', tone: 'soon' },
  pending: { label: 'Pending review', tone: 'soon' },
};

export function reviewBadge(status: LawRow['reviewStatus']): StatusInfo | null {
  return status ? REVIEW[status] : null;
}

export type PartyKey = 'progressive' | 'libertarian' | 'technocrat' | 'moderate' | 'conservative';

export const PARTIES: Record<PartyKey, { label: string; swatch: string }> = {
  progressive: { label: 'Progressive', swatch: 'bg-party-progressive' },
  libertarian: { label: 'Libertarian', swatch: 'bg-party-libertarian' },
  technocrat: { label: 'Technocrat', swatch: 'bg-party-technocrat' },
  moderate: { label: 'Moderate', swatch: 'bg-party-moderate' },
  conservative: { label: 'Conservative', swatch: 'bg-party-conservative' },
};

export function partyOf(alignment: string | null | undefined) {
  return alignment && alignment in PARTIES ? PARTIES[alignment as PartyKey] : null;
}
