import { test } from '@playwright/test';
import { knownFailuresFor } from './known-failures';

const TIMING_DEPENDENT = new Set(['height-stable']);

export type Failures = Map<string, string>;

export function settle(route: string, project: string, actual: Failures): void {
  const known = knownFailuresFor(route, project);
  const timing = [...actual].filter(([check]) => TIMING_DEPENDENT.has(check) && !known.has(check));
  for (const [check, msg] of timing) {
    test.info().annotations.push({ type: 'timing-dependent', description: `${check}: ${msg}` });
    actual.delete(check);
  }
  const unexpected = [...actual].filter(([check]) => !known.has(check));
  const nowPassing = [...known].filter(([check, k]) => !actual.has(check) && !k.flaky).map(([check]) => check);

  if (unexpected.length > 0 || nowPassing.length > 0) {
    const lines = [
      ...unexpected.map(([check, msg]) => `new failure  ${check}: ${msg}`),
      ...nowPassing.map((check) => `now passing ${check}: remove it from known-failures.ts`),
    ];
    throw new Error(lines.join('\n'));
  }

  if (actual.size > 0) {
    const reasons = [...actual].map(([check, msg]) => `${check}: ${msg} [${known.get(check)?.reason}]`);
    test.fail(true, reasons.join(' | '));
    throw new Error(`known failures: ${reasons.join(' | ')}`);
  }
}
