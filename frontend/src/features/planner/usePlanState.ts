import { savePlan } from './planner.thunks';
import type { Edit } from './planner.api';
import { selectPlannerStatus, selectPlannerError } from './planner.selectors';

import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { SessionUser } from '../auth/auth.types';

import { readPlan } from '../dashboard/planner.js';
import type { Plan, Task } from './planner.types';

export function usePlanEditor(user: SessionUser) {
  const dispatch = useAppDispatch();
  const plan = useAppSelector((state) =>
    state.planner.ownerId === user.id ? state.planner.plan : null,
  );
  const saving = useAppSelector(selectPlannerStatus) === 'loading';
  const failure = useAppSelector(selectPlannerError);
  const saveEdit = (next: Plan, edit: Edit) =>
    dispatch(savePlan({ user, plan: next, edit })).unwrap();
  async function writeTask(task: Task, action: 'create' | 'update' | 'delete') {
    if (!plan || saving) throw new Error('Wait for the current save to finish.');
    const current = user.demo ? readPlan(window.localStorage, user) : plan;
    const tasks =
      action === 'create'
        ? [...current.tasks, task]
        : action === 'delete'
          ? current.tasks.filter((t) => t.id !== task.id)
          : current.tasks.map((t) => (t.id === task.id ? task : t));
    await saveEdit({ ...current, tasks }, { kind: 'task', task, action });
  }
  function updatePlan(update: (plan: Plan) => Plan, edit: Edit) {
    if (!plan) throw new Error('Load your planner before editing.');
    return saveEdit(update(user.demo ? readPlan(window.localStorage, user) : plan), edit);
  }
  return { plan, saving, failure, saveEdit, writeTask, updatePlan };
}
