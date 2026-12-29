import { asyncHandler } from '../middleware/asyncHandler.js';

export const getPlannerSummary = asyncHandler(async (_request, response) => {
  response.json({ data: { year: 2027, quarters: 4, goals: 0, tasks: 0, completionRate: 0 } });
});
