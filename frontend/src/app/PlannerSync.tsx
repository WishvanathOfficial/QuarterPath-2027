import { useLayoutEffect } from 'react';
import { useAppDispatch, useAppSelector } from './hooks';
import { selectUser } from '../features/auth/auth.selectors';
import { clearPlanner } from '../features/planner/planner.slice';
import { loadPlan } from '../features/planner/planner.thunks';

/** Only the demo subscribes to browser saves. */
export function PlannerSync() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);

  useLayoutEffect(() => {
    if (!user) {
      dispatch(clearPlanner());
      return;
    }
    const refresh = () => {
      void dispatch(loadPlan(user));
    };
    refresh();
    if (!user.demo) return;

    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
    };
  }, [dispatch, user]);

  return null;
}
