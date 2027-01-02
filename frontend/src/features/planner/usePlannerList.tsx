import { useMemo, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { SessionUser } from '../auth/auth.types';
import type { ListQuery } from './planner.types';
import { loadList, loadPlan } from './planner.thunks';
import { selectList } from './planner.selectors';
import Button from '../../components/ui/Button';

export function usePlannerList(
  user: SessionUser,
  version: number | undefined,
  kind: ListQuery['kind'],
  period = 0,
) {
  const dispatch = useAppDispatch();
  const cached = useAppSelector(selectList);
  const query = useMemo(
    () => (user.demo || !version ? null : { owner: user.id, version, kind, period }),
    [user.id, user.demo, version, kind, period],
  );
  const current =
    query &&
    cached?.query.owner === query.owner &&
    cached.query.version === version &&
    cached.query.kind === kind &&
    cached.query.period === period
      ? cached
      : undefined;
  useEffect(() => {
    if (query && !current) void dispatch(loadList(query));
  }, [query, current, dispatch]);
  const feedback = current?.requestId ? (
    <span className="visually-hidden" role="status">
      Updating {kind}…
    </span>
  ) : current?.error && query ? (
    <div role="alert">
      <p>{current.error} Showing the loaded plan.</p>
      <Button onClick={() => dispatch(loadList(query))}>Retry</Button>
      <Button onClick={() => dispatch(loadPlan(user))}>Reload plan</Button>
    </div>
  ) : null;
  return { data: current?.data, feedback };
}
