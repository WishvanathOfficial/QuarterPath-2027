import { readPlan, statistics } from '../dashboard/planner.js';

export const categories = ['Career', 'Health', 'Personal', 'Family', 'Finance', 'Relationships', 'Learning'];
export function selectedQuarter(value, fallback = 1) {
  return /^[1-4]$/.test(value || '') ? Number(value) : fallback;
}
export function quarterTasks(plan, quarter) {
  return plan.tasks.filter((task) => task.date.startsWith('2027-') && Math.ceil(Number(task.date.slice(5, 7)) / 3) === quarter);
}
export function goalStats(plan, goal) {
  return statistics(quarterTasks(plan, goal.q).filter((task) => task.goal === goal.id));
}
export function removeGoal(plan, id) {
  return { ...plan, goals: plan.goals.filter((goal) => goal.id !== id), tasks: plan.tasks.map((task) => task.goal === id ? { ...task, goal: '' } : task) };
}
export function updatePlan(storage, user, update) {
  const next = update(readPlan(storage, user));
  storage.setItem(`quarterpath.planner.${user.id}`, JSON.stringify(next));
  return next;
}
