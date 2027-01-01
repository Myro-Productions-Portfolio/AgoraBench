import type { FullConfig } from '@playwright/test';
import { resolveTarget } from './target';
import type { SampleIds } from './routes';

async function firstId(baseURL: string, apiPath: string): Promise<string> {
  const res = await fetch(`${baseURL}${apiPath}`, { method: 'GET', headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`GET ${apiPath} returned ${res.status}`);
  const body = (await res.json()) as { data?: Array<{ id?: string }> };
  const id = body.data?.[0]?.id;
  if (!id) throw new Error(`GET ${apiPath} returned no rows to take a sample id from`);
  return id;
}

export default async function globalSetup(_config: FullConfig): Promise<void> {
  const { baseURL } = resolveTarget();
  const [agents, laws, forum, court, elections, parties, legislation] = await Promise.all([
    firstId(baseURL, '/api/agents/directory'),
    firstId(baseURL, '/api/laws'),
    firstId(baseURL, '/api/forum/threads'),
    firstId(baseURL, '/api/court/cases'),
    firstId(baseURL, '/api/elections/past'),
    firstId(baseURL, '/api/parties/list?page=1&limit=1'),
    firstId(baseURL, '/api/legislation'),
  ]);
  const ids: SampleIds = { agents, laws, forum, court, elections, parties, legislation, capitol: 'party-hall' };
  process.env.E2E_SAMPLE_IDS = JSON.stringify(ids);
}
