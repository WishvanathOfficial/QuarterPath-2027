import type { SessionUser } from '../auth/auth.types';
import type { Plan, Task } from '../planner/planner.types';

export const quarters: string[];
export const ranges: string[];
export function planningDate(demo?: boolean, now?: Date): string;
export function statistics(tasks: Task[]): {
  total: number;
  completed: number;
  outstanding: number;
  rate: number;
};
export function yearlyStatistics(plan: Plan): ReturnType<typeof statistics>;
export function initialPlan(demo?: boolean): Plan;
export function readPlan(storage: Storage, user: SessionUser): Plan;
export function normalizeImportedPlan(value: unknown): Plan;
