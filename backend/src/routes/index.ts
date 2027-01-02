import planRouter from './plan.routes.js';
import { Router } from 'express';
import healthRouter from './health.routes.js';
import plannerRouter from './planner.routes.js';
import authRouter from './auth.routes.js';

const router = Router();

router.use('/health', healthRouter);
router.use('/planner', plannerRouter);
router.use('/plans', planRouter);
router.use('/auth', authRouter);

export default router;
