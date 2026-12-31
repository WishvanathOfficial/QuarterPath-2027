import { asyncHandler } from '../middleware/asyncHandler.js';
import { getPlannerSummary as getSummary } from '../services/planner.service.js';

export const getPlannerSummary = asyncHandler(async (_request, response) => {
  response.json({ data: getSummary() });
});
