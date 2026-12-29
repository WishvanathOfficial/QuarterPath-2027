import { Router } from 'express';
import { getPlannerSummary } from '../controllers/planner.controller.js';

const router = Router();

router.get('/summary', getPlannerSummary);

export default router;
