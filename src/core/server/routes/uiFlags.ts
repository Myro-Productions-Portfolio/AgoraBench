import { Router } from 'express';
import { normalizeUiFlags } from '@shared/uiFlags';
import { getRuntimeConfig } from '../runtimeConfig.js';

const router = Router();

/* GET /api/ui-flags — public per-page Old/New switch read by the client shell */
router.get('/ui-flags', (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=30');
  res.json({ success: true, data: normalizeUiFlags(getRuntimeConfig().uiFlags) });
});

export default router;
