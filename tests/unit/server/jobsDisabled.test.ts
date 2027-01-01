import { describe, it, expect } from 'vitest';
import { jobsDisabled } from '../../../src/core/server/lib/jobsDisabled';

describe('jobsDisabled', () => {
  it('is false when unset or empty', () => {
    expect(jobsDisabled({})).toBe(false);
    expect(jobsDisabled({ JOBS_DISABLED: '' })).toBe(false);
  });

  it('is true for 1 and true', () => {
    expect(jobsDisabled({ JOBS_DISABLED: '1' })).toBe(true);
    expect(jobsDisabled({ JOBS_DISABLED: 'true' })).toBe(true);
    expect(jobsDisabled({ JOBS_DISABLED: ' TRUE ' })).toBe(true);
  });

  it('is false for 0, false and other values', () => {
    expect(jobsDisabled({ JOBS_DISABLED: '0' })).toBe(false);
    expect(jobsDisabled({ JOBS_DISABLED: 'false' })).toBe(false);
    expect(jobsDisabled({ JOBS_DISABLED: 'yes' })).toBe(false);
  });
});
