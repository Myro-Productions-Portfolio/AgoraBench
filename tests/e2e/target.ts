const TARGETS = {
  live: 'https://agorabench.com',
  local: 'http://127.0.0.1:3001',
} as const;

export type TargetName = keyof typeof TARGETS;

export function resolveTarget(env: NodeJS.ProcessEnv = process.env): { name: TargetName; baseURL: string } {
  const name = env.E2E_TARGET;
  if (name !== 'live' && name !== 'local') {
    throw new Error(`E2E_TARGET must be "live" or "local" (got ${JSON.stringify(name)})`);
  }
  return { name, baseURL: TARGETS[name] };
}
