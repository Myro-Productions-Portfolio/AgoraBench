import { Router } from 'express';
import { db } from '@db/connection';
import { tickLog } from '@db/schema/index';
import { isNotNull, max } from 'drizzle-orm';
import { getSimulationStatus } from '../jobs/agentTick.js';
import { getRuntimeConfig } from '../runtimeConfig.js';

export type ClockState = 'live' | 'paused' | 'late';

export interface ClockData {
  tick: number;
  lastTickAt: string | null;
  intervalMs: number;
  nextTickAt: string | null;
  state: ClockState;
}

export function computeClock(input: {
  completed: number;
  lastTickAt: Date | null;
  intervalMs: number;
  isPaused: boolean;
  now: Date;
}): ClockData {
  const { completed, lastTickAt, intervalMs, isPaused, now } = input;
  const next = lastTickAt ? new Date(lastTickAt.getTime() + intervalMs) : null;
  let state: ClockState = 'live';
  if (isPaused) state = 'paused';
  else if (next && now.getTime() > next.getTime() + intervalMs) state = 'late';
  return {
    tick: completed,
    lastTickAt: lastTickAt ? lastTickAt.toISOString() : null,
    intervalMs,
    nextTickAt: next ? next.toISOString() : null,
    state,
  };
}

const router = Router();

/* GET /api/clock — public tick counter and countdown source for the footer.
   tick is the completed tick_log count, the same number /court/stats shows. */
router.get('/clock', async (_req, res, next) => {
  try {
    const [status, [row]] = await Promise.all([
      getSimulationStatus(),
      db.select({ lastFiredAt: max(tickLog.firedAt) }).from(tickLog).where(isNotNull(tickLog.completedAt)),
    ]);
    const data = computeClock({
      completed: status.completed,
      lastTickAt: row?.lastFiredAt ?? null,
      intervalMs: getRuntimeConfig().tickIntervalMs,
      isPaused: status.isPaused,
      now: new Date(),
    });
    res.setHeader('Cache-Control', 'public, max-age=15');
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

export default router;
