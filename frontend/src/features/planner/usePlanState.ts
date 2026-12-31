import { useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { SessionUser } from '../auth/auth.types';
import { setPlanSnapshot } from './planner.slice';
import type { Plan } from './planner.types';

/** Redux-backed state with the same interface as the pages' former local state. */
export function usePlanState(
  initialPlan: Plan | null,
  user: SessionUser,
): [Plan | null, (plan: Plan | null) => void] {
  const dispatch = useAppDispatch();
  const stored = useAppSelector((state) => state.planner);
  const plan = stored.ownerId === user.id ? stored.plan : initialPlan;
  const setPlan = useCallback(
    (next: Plan | null) => {
      dispatch(setPlanSnapshot({ ownerId: user.id, plan: next }));
    },
    [dispatch, user.id],
  );
  return [plan, setPlan];
}
