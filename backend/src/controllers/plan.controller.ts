import type { z } from 'zod';
import { asyncHandler } from '../middleware/asyncHandler.js';
import * as schemas from '../validators/plan.validator.js';
import { annualPlan } from '../services/plan.service.js';
import * as queries from '../services/planQueries.js';
import { exportBackup, previewBackup } from '../services/backup.service.js';

function endpoint<T>(
  schema: z.ZodType<T>,
  edit?: (input: T) => schemas.PlanEdit,
  project?: (snapshot: Awaited<ReturnType<typeof annualPlan>>, input: T) => unknown,
) {
  return asyncHandler(async (request, response) => {
    const result = schema.safeParse(request);
    if (!result.success)
      throw Object.assign(
        new Error('Invalid plan request. Check the year, period, version and field lengths.'),
        { status: 400, code: 'VALIDATION_ERROR' },
      );
    const data = await annualPlan(response.locals.auth.userId, edit?.(result.data));
    const output = project ? project(data, result.data) : data;
    response.set('Cache-Control', 'no-store');
    if (typeof output === 'string') {
      response.attachment('QuarterPath-2027.csv').type('text/csv').send(output);
      return;
    }
    response.json({ data: output });
  });
}

export const read = endpoint(schemas.snapshot);
export const updateVision = endpoint(schemas.vision, (input) => ({ kind: 'vision', input }));
export const updateQuarter = endpoint(schemas.quarterPlan, (input) => ({ kind: 'quarter', input }));
export const updateMilestone = endpoint(schemas.milestone, (input) => ({
  kind: 'milestone',
  input,
}));

export const createGoal = endpoint(schemas.createGoal, (input) => ({ kind: 'createGoal', input }));
export const updateGoal = endpoint(schemas.updateGoal, (input) => ({ kind: 'updateGoal', input }));
export const deleteGoal = endpoint(schemas.deleteGoal, (input) => ({ kind: 'deleteGoal', input }));

export const createTask = endpoint(schemas.createTask, (input) => ({ kind: 'createTask', input }));
export const updateTask = endpoint(schemas.updateTask, (input) => ({ kind: 'updateTask', input }));
export const deleteTask = endpoint(schemas.deleteTask, (input) => ({ kind: 'deleteTask', input }));
export const calendar = endpoint(schemas.calendar, undefined, queries.calendar);
export const goals = endpoint(schemas.goals, undefined, queries.goals);

export const review = endpoint(schemas.review, (input) => ({ kind: 'review', input }));
export const history = endpoint(schemas.history, undefined, queries.history);
export const reports = endpoint(schemas.reports, undefined, queries.reports);
export const dashboard = endpoint(schemas.snapshot, undefined, (plan) => ({
  version: plan.version,
  ...plan.dashboard,
}));

export const download = endpoint(schemas.snapshot, undefined, exportBackup);
export const preview = endpoint(schemas.preview, undefined, previewBackup);
export const restore = endpoint(schemas.restore, (input) => ({ kind: 'restore', input }));
export const csv = endpoint(schemas.reports, undefined, queries.csv);
