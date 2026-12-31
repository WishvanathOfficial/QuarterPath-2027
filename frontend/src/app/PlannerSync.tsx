import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from './hooks';
import { selectUser } from '../features/auth/auth.selectors';
import { clearPlanner } from '../features/planner/planner.slice';
import { loadPlan } from '../features/planner/planner.thunks';

/** Keeps Redux in step with existing browser saves during the UI migration. */
export function PlannerSync() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);

  useEffect(() => {
    if (!user) {
      dispatch(clearPlanner());
      return;
    }
    const refresh = () => {
      void dispatch(loadPlan(user));
    };
    refresh();
    window.addEventListener('quarterpath:plan-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('quarterpath:plan-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [dispatch, user]);

  return null;
}
