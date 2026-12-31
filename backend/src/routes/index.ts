import { Router } from 'express';
import healthRouter from './health.routes.js';
import plannerRouter from './planner.routes.js';

const router = Router();

router.use('/health', healthRouter);
router.use('/planner', plannerRouter);

export default router;
