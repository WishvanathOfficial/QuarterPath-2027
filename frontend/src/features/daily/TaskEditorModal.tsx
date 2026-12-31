import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { categories } from '../quarters/quarterPlan.js';
import type { FormEvent } from 'react';
import type { Goal, Task } from '../planner/planner.types';

const statuses = ['Planned', 'In progress', 'Completed'];
const priorities = ['Low', 'Medium', 'High'];

interface TaskEditorModalProps {
  date: string;
  error: string;
  goals: Goal[];
  onChange: (task: Task) => void;
  onClose: () => void;
  onDelete?: () => void;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
  task: Task | null;
}

export default function TaskEditorModal({
  date,
  error,
  goals,
  onChange,
  onClose,
  onDelete,
  onSave,
  task,
}: TaskEditorModalProps) {
  const taskQuarter = Math.ceil(Number((task?.date || date).slice(5, 7)) / 3);
  const availableGoals = goals.filter((goal) => goal.q === taskQuarter);

  function changeDate(nextDate: string) {
    if (!task) return;
    const eligibleGoals = goals.filter(
      (goal) => goal.q === Math.ceil(Number(nextDate.slice(5, 7)) / 3),
    );
    onChange({
      ...task,
      date: nextDate,
      goal: eligibleGoals.some((goal) => goal.id === task.goal) ? task.goal : '',
    });
  }

  return (
    <Modal open={!!task} onClose={onClose} title={task?.id ? 'Edit task' : 'Schedule a task'}>
      {task && (
        <form className="ui-form" key={task.id || 'new-task'} onSubmit={onSave}>
          <label>
            Task title
            <input
              name="title"
              defaultValue={task.title}
              placeholder="e.g. Review React architecture"
              maxLength={160}
              required
              autoFocus
            />
          </label>
          <div className="daily-form-row">
            <label>
              Scheduled date
              <input
                name="date"
                type="date"
                min="2027-01-01"
                max="2027-12-31"
                value={task.date}
                onChange={(event) => changeDate(event.target.value)}
                required
              />
            </label>
            <label>
              Life area
              <select name="category" defaultValue={task.category}>
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Linked goal
            <select
              name="goal"
              value={task.goal || ''}
              onChange={(event) => onChange({ ...task, goal: event.target.value })}
            >
              <option value="">No linked goal</option>
              {availableGoals.map((goal) => (
                <option value={goal.id} key={goal.id}>
                  {goal.title}
                </option>
              ))}
            </select>
          </label>
          <div className="daily-form-row">
            <label>
              Priority
              <select name="priority" defaultValue={task.priority || 'Medium'}>
                {priorities.map((priority) => (
                  <option key={priority}>{priority}</option>
                ))}
              </select>
            </label>
            <label>
              Status
              <select name="status" defaultValue={task.status}>
                {statuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Completed on (if completed)
            <input
              name="completedOn"
              type="date"
              min="2027-01-01"
              max="2027-12-31"
              defaultValue={task.completedOn || ''}
            />
          </label>
          <small>
            When a task is marked complete, its completion date defaults to the selected day. A task
            may be completed after its scheduled date.
          </small>
          <label>
            Notes
            <textarea
              name="notes"
              defaultValue={task.notes || ''}
              placeholder="Details, links or expected result"
              maxLength={2000}
              rows={3}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="ui-form__actions">
            {task.id && onDelete && (
              <Button type="button" variant="danger" onClick={onDelete}>
                Delete task
              </Button>
            )}
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">{task.id ? 'Save changes' : 'Create task'}</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
