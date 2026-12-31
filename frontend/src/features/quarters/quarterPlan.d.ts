import type { SessionUser } from '../auth/auth.types';
import type { Goal, Plan, Task } from '../planner/planner.types';
import { statistics } from '../dashboard/planner';

export const categories: string[];
export function selectedMonth(value: string | null, fallback?: number): number;
export function selectedQuarter(value: string | null, fallback?: number): number;
export function quarterTasks(plan: Plan, quarter: number): Task[];
export function goalStats(plan: Plan, goal: Goal): ReturnType<typeof statistics>;
export function removeGoal(plan: Plan, id: string): Plan;
export function updatePlan(storage: Storage, user: SessionUser, update: (plan: Plan) => Plan): Plan;
