import type { PairKind } from './contrast';

export interface PairSpec {
  name: string;
  tokens: string;
  surface: string;
  ink: string;
  kind: PairKind;
}

/* Class names are written out in full so Tailwind's scanner finds them. */
export const ROLE_PAIRS: PairSpec[] = [
  { name: 'Page', tokens: 'background / foreground', surface: 'bg-background', ink: 'text-foreground', kind: 'text' },
  { name: 'Panel', tokens: 'card / card-foreground', surface: 'bg-card', ink: 'text-card-foreground', kind: 'text' },
  { name: 'Popover', tokens: 'popover / popover-foreground', surface: 'bg-popover', ink: 'text-popover-foreground', kind: 'text' },
  { name: 'Primary', tokens: 'primary / primary-foreground', surface: 'bg-primary', ink: 'text-primary-foreground', kind: 'text' },
  { name: 'Secondary', tokens: 'secondary / secondary-foreground', surface: 'bg-secondary', ink: 'text-secondary-foreground', kind: 'text' },
  { name: 'Muted', tokens: 'muted / muted-foreground', surface: 'bg-muted', ink: 'text-muted-foreground', kind: 'text' },
  { name: 'Accent', tokens: 'accent / accent-foreground', surface: 'bg-accent', ink: 'text-accent-foreground', kind: 'text' },
  { name: 'Destructive on page', tokens: 'destructive on background', surface: 'bg-background', ink: 'text-destructive', kind: 'text' },
];

export const TEXT_PAIRS: PairSpec[] = [
  { name: 'Secondary text on page', tokens: 'muted-foreground on background', surface: 'bg-background', ink: 'text-muted-foreground', kind: 'text' },
  { name: 'Secondary text on panel', tokens: 'muted-foreground on card', surface: 'bg-card', ink: 'text-muted-foreground', kind: 'text' },
  { name: 'Gold text on page', tokens: 'primary on background', surface: 'bg-background', ink: 'text-primary', kind: 'text' },
  { name: 'Gold text on panel', tokens: 'primary on card', surface: 'bg-card', ink: 'text-primary', kind: 'text' },
  { name: 'KPI number', tokens: 'foreground on kpi', surface: 'bg-kpi', ink: 'text-foreground', kind: 'text' },
  { name: 'Panel header title', tokens: 'foreground on header-bar', surface: 'bg-header-bar', ink: 'text-foreground', kind: 'text' },
  { name: 'Up arrow on panel', tokens: 'up on card', surface: 'bg-card', ink: 'text-up', kind: 'text' },
  { name: 'Down arrow on panel', tokens: 'down on card', surface: 'bg-card', ink: 'text-down', kind: 'text' },
  { name: 'Coming soon on page', tokens: 'soon on background', surface: 'bg-background', ink: 'text-soon', kind: 'text' },
  { name: 'LIVE badge', tokens: 'frame on live-badge', surface: 'bg-live-badge', ink: 'text-frame', kind: 'text' },
  { name: 'Lead story header', tokens: 'frame on story-lead-bar', surface: 'bg-story-lead-bar', ink: 'text-frame', kind: 'text' },
  { name: 'Breaking story header', tokens: 'frame on story-breaking-bar', surface: 'bg-story-breaking-bar', ink: 'text-frame', kind: 'text' },
  { name: 'Developing story header', tokens: 'frame on story-developing-bar', surface: 'bg-story-developing-bar', ink: 'text-frame', kind: 'text' },
  { name: 'Analysis story header', tokens: 'frame on story-analysis-bar', surface: 'bg-story-analysis-bar', ink: 'text-frame', kind: 'text' },
  { name: 'Lead accent on panel', tokens: 'story-lead-accent on card', surface: 'bg-card', ink: 'text-story-lead-accent', kind: 'text' },
  { name: 'Breaking accent on panel', tokens: 'story-breaking-accent on card', surface: 'bg-card', ink: 'text-story-breaking-accent', kind: 'text' },
  { name: 'Developing accent on panel', tokens: 'story-developing-accent on card', surface: 'bg-card', ink: 'text-story-developing-accent', kind: 'text' },
  { name: 'Analysis accent on panel', tokens: 'story-analysis-accent on card', surface: 'bg-card', ink: 'text-story-analysis-accent', kind: 'text' },
  { name: 'Progressive initial on panel', tokens: 'party-progressive on card', surface: 'bg-card', ink: 'text-party-progressive', kind: 'text' },
  { name: 'Libertarian initial on panel', tokens: 'party-libertarian on card', surface: 'bg-card', ink: 'text-party-libertarian', kind: 'text' },
  { name: 'Technocrat initial on panel', tokens: 'party-technocrat on card', surface: 'bg-card', ink: 'text-party-technocrat', kind: 'text' },
  { name: 'Moderate initial on panel', tokens: 'party-moderate on card', surface: 'bg-card', ink: 'text-party-moderate', kind: 'text' },
  { name: 'Conservative initial on panel', tokens: 'party-conservative on card', surface: 'bg-card', ink: 'text-party-conservative', kind: 'text' },
];

export const UI_PAIRS: PairSpec[] = [
  { name: 'Panel border on page', tokens: 'border on background', surface: 'bg-background', ink: 'text-border', kind: 'ui' },
  { name: 'Row divider on panel', tokens: 'divider on card', surface: 'bg-card', ink: 'text-divider', kind: 'ui' },
  { name: 'Input border on page', tokens: 'input on background', surface: 'bg-background', ink: 'text-input', kind: 'ui' },
  { name: 'Input border on panel', tokens: 'input on card', surface: 'bg-card', ink: 'text-input', kind: 'ui' },
  { name: 'Focus ring on page', tokens: 'ring on background', surface: 'bg-background', ink: 'text-ring', kind: 'ui' },
  { name: 'Focus ring on panel', tokens: 'ring on card', surface: 'bg-card', ink: 'text-ring', kind: 'ui' },
  { name: 'Frame line on page', tokens: 'frame on background', surface: 'bg-background', ink: 'text-frame', kind: 'ui' },
  { name: 'Progressive fill on panel', tokens: 'party-progressive on card', surface: 'bg-card', ink: 'text-party-progressive', kind: 'ui' },
  { name: 'Libertarian fill on panel', tokens: 'party-libertarian on card', surface: 'bg-card', ink: 'text-party-libertarian', kind: 'ui' },
  { name: 'Technocrat fill on panel', tokens: 'party-technocrat on card', surface: 'bg-card', ink: 'text-party-technocrat', kind: 'ui' },
  { name: 'Moderate fill on panel', tokens: 'party-moderate on card', surface: 'bg-card', ink: 'text-party-moderate', kind: 'ui' },
  { name: 'Conservative fill on panel', tokens: 'party-conservative on card', surface: 'bg-card', ink: 'text-party-conservative', kind: 'ui' },
];
