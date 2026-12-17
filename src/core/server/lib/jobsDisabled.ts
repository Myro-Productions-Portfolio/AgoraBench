const TRUTHY = new Set(['1', 'true']);

export function jobsDisabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return TRUTHY.has((env.JOBS_DISABLED ?? '').trim().toLowerCase());
}
