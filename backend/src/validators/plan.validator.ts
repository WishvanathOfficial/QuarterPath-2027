import { z } from 'zod';
import { reviewPeriod } from '../services/periods.js';

const year = z.literal('2027');
const quarter = z
  .string()
  .regex(/^[1-4]$/)
  .transform(Number);
const month = z
  .string()
  .regex(/^[1-3]$/)
  .transform(Number);
const version = z.number().int().positive().max(4294967294);
const text = z.string().trim().max(500);
const query = z.strictObject({});
export const snapshot = z.object({
  params: z.strictObject({ year }),
  query,
  body: z.strictObject({}).optional(),
});
export const vision = snapshot.extend({
  body: z.strictObject({ version, vision: z.string().trim().max(2000) }),
});
export const quarterPlan = snapshot.extend({
  params: z.strictObject({ year, quarter }),
  body: z.strictObject({
    version,
    theme: z.string().trim().max(120),
    focus: z.string().trim().max(1500),
    months: z.tuple([text, text, text]),
  }),
});
export const milestone = snapshot.extend({
  params: z.strictObject({ year, quarter, month }),
  body: z.strictObject({ version, text }),
});

export const category = z.enum([
  'Career',
  'Learning',
  'Health',
  'Family',
  'Finance',
  'Personal',
  'Other',
]);
const goalParams = z.strictObject({ year, quarter });
const goalIdParams = goalParams.extend({ id: z.uuid() });
export const goalFields = z.strictObject({
  title: z.string().trim().min(1).max(180),
  lifeArea: category,
  target: text.min(1),
});
export const createGoal = snapshot.extend({
  params: goalParams,
  body: goalFields.extend({ version }),
});
export const updateGoal = createGoal.extend({ params: goalIdParams });
export const deleteGoal = updateGoal.extend({ body: z.strictObject({ version }) });

export const date2027 = z.iso.date().refine((value) => value.startsWith('2027-'));
const status = z.enum(['planned', 'in_progress', 'completed']);
export const taskFields = z.strictObject({
  title: z.string().trim().min(1).max(220),
  category,
  scheduledDate: date2027,
  goalId: z.uuid().nullable(),
  priority: z.enum(['low', 'medium', 'high']),
  status,
  completedOn: date2027.nullable(),
  notes: z.string().max(2000),
});
const taskBody = taskFields
  .extend({ version })
  .refine((t) => (t.status === 'completed') === (t.completedOn !== null));
const taskParams = z.strictObject({ year, id: z.uuid() });
export const createTask = snapshot.extend({ body: taskBody });
export const updateTask = createTask.extend({ params: taskParams });
export const deleteTask = snapshot.extend({
  params: taskParams,
  body: z.strictObject({ version }),
});
export const paging = {
  limit: z
    .string()
    .regex(/^[1-9]\d{0,2}$/)
    .transform(Number)
    .pipe(z.number().max(100))
    .optional()
    .default(50),
  offset: z
    .string()
    .regex(/^(0|[1-9]\d{0,6})$/)
    .transform(Number)
    .optional()
    .default(0),
};
export const calendar = snapshot.extend({
  query: z
    .strictObject({
      ...paging,
      from: date2027,
      to: date2027,
      status: status.optional(),
      by: z.enum(['scheduledDate', 'completedOn']).default('scheduledDate'),
    })
    .refine((q) => q.from <= q.to),
});
export const goals = snapshot.extend({ params: goalParams, query: z.strictObject(paging) });

const reviewType = z.enum(['weekly', 'monthly', 'quarterly', 'annual']);
const reflection = z.string().trim().max(2000);
export const review = snapshot.extend({
  params: z.strictObject({ year, type: reviewType }),
  body: z.strictObject({
    version,
    selectedDate: date2027,
    wins: reflection,
    challenges: reflection,
    nextSteps: reflection,
  }),
});
export const history = snapshot.extend({
  query: z
    .strictObject({
      ...paging,
      type: reviewType.optional(),
      from: date2027.optional(),
      to: date2027.optional(),
    })
    .refine((q) => !q.from || !q.to || q.from <= q.to),
});
export const reports = snapshot.extend({
  query: z.strictObject({
    period: z.enum(['annual', 'Q1', 'Q2', 'Q3', 'Q4']).default('annual'),
    asOf: date2027.optional(),
  }),
});
export const csv = reports.extend({
  query: reports.shape.query.extend({
    version: z
      .string()
      .regex(/^[1-9]\d*$/)
      .transform(Number)
      .pipe(z.number().int().positive())
      .optional(),
  }),
});
const externalId = z.string().min(1).max(128);
const backupGoal = z.strictObject({
  id: externalId,
  q: z.number().int().min(1).max(4),
  category,
  title: goalFields.shape.title,
  target: text,
});
const backupTask = z.strictObject({
  id: externalId,
  title: taskFields.shape.title,
  category,
  date: date2027,
  goal: z.string().max(128),
  priority: z.enum(['Low', 'Medium', 'High']),
  status: z.enum(['Planned', 'In progress', 'Completed']),
  completedOn: z.union([date2027, z.literal('')]),
  notes: taskFields.shape.notes,
});
const backupReview = z.strictObject({
  key: z.string(),
  type: reviewType,
  date: date2027,
  wins: reflection,
  challenges: reflection,
  next: reflection,
  updatedAt: z.union([z.iso.datetime(), z.literal('')]).optional(),
});
export const backup = z
  .strictObject({
    vision: vision.shape.body.shape.vision,
    quarters: z.record(z.string().regex(/^[1-4]$/), quarterPlan.shape.body.omit({ version: true })),
    goals: z.array(backupGoal).max(1000),
    tasks: z.array(backupTask).max(10000),
    reviews: z.array(backupReview).max(100),
  })
  .refine((data) => {
    const goals = new Map(data.goals.map((g) => [g.id, g.q]));
    return (
      goals.size === data.goals.length &&
      new Set(data.tasks.map((t) => t.id)).size === data.tasks.length &&
      new Set(data.reviews.map((r) => r.key)).size === data.reviews.length &&
      data.goals.every((g) => data.quarters[g.q]) &&
      data.tasks.every(
        (t) =>
          (t.status === 'Completed') === !!t.completedOn &&
          (!t.goal || goals.get(t.goal) === Math.ceil(Number(t.date.slice(5, 7)) / 3)),
      ) &&
      data.reviews.every((r) => r.key === reviewPeriod(r.type, r.date).periodKey)
    );
  }, 'Check duplicate IDs, missing quarters, goal links, completion dates and review periods.');
export const preview = snapshot.extend({ body: z.strictObject({ version, backup }) });
export const restore = preview.extend({
  body: preview.shape.body.extend({ receipt: z.string().regex(/^[a-f0-9]{64}$/) }),
});
export type PlanEdit =
  | { kind: 'restore'; input: z.output<typeof restore> }
  | { kind: 'review'; input: z.output<typeof review> }
  | { kind: 'createTask'; input: z.output<typeof createTask> }
  | { kind: 'updateTask'; input: z.output<typeof updateTask> }
  | { kind: 'deleteTask'; input: z.output<typeof deleteTask> }
  | { kind: 'createGoal'; input: z.output<typeof createGoal> }
  | { kind: 'updateGoal'; input: z.output<typeof updateGoal> }
  | { kind: 'deleteGoal'; input: z.output<typeof deleteGoal> }
  | { kind: 'vision'; input: z.output<typeof vision> }
  | { kind: 'quarter'; input: z.output<typeof quarterPlan> }
  | { kind: 'milestone'; input: z.output<typeof milestone> };
