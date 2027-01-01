import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';

export default class SummaryReporter implements Reporter {
  private counts = new Map<string, { passed: number; expectedFail: number; unexpected: number; skipped: number }>();

  onTestEnd(test: TestCase, result: TestResult): void {
    const project = test.parent.project()?.name ?? 'unknown';
    const c = this.counts.get(project) ?? { passed: 0, expectedFail: 0, unexpected: 0, skipped: 0 };
    const outcome = test.outcome();
    if (outcome === 'skipped') c.skipped += 1;
    else if (outcome === 'unexpected' || outcome === 'flaky') c.unexpected += 1;
    else if (test.expectedStatus === 'failed') c.expectedFail += 1;
    else if (result.status === 'passed') c.passed += 1;
    this.counts.set(project, c);
  }

  onEnd(result: FullResult): void {
    for (const [project, c] of this.counts) {
      console.log(`[e2e] ${project}: ${c.passed} passed, ${c.expectedFail} expected-fail (known), ${c.unexpected} unexpected, ${c.skipped} skipped`);
    }
    console.log(`[e2e] overall: ${result.status}`);
  }
}
