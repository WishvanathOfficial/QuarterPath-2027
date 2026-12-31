import { readPlan } from '../dashboard/planner.js';
import type { SessionUser } from '../auth/auth.types';
import type { Plan } from './planner.types';

export const plannerApi = {
  read(user: SessionUser): Plan {
    return readPlan(window.localStorage, user) as Plan;
  },
  save(user: SessionUser, plan: Plan): Plan {
    window.localStorage.setItem(`quarterpath.planner.${user.id}`, JSON.stringify(plan));
    window.dispatchEvent(new Event('quarterpath:plan-updated'));
    return plan;
  },
};
