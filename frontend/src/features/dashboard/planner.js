export const quarters = ['Foundation', 'Build & Grow', 'Accelerate', 'Achieve & Reflect'];
export const ranges = ['January – March', 'April – June', 'July – September', 'October – December'];

export function planningDate(demo, now = new Date()) {
  if (demo) return '2027-01-18';
  const local = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return local < '2027-01-01' ? '2027-01-01' : local > '2027-12-31' ? '2027-12-31' : local;
}
export function statistics(tasks) {
  const completed = tasks.filter((task) => task.status === 'Completed').length;
  return { total: tasks.length, completed, outstanding: tasks.length - completed, rate: tasks.length ? Math.round(completed / tasks.length * 100) : 0 };
}
export function initialPlan(demo) {
  return { vision: demo ? 'Build an intentional year: grow my skills, make time for health, and stay connected with family.' : '', goals: [], reviews: [], tasks: demo ? [
    { id: 'sample-1', title: 'Define my first quarterly milestone', date: '2027-01-18', status: 'Completed', category: 'Career' },
    { id: 'sample-2', title: 'Take an evening walk', date: '2027-01-18', status: 'Planned', category: 'Health' },
    { id: 'sample-3', title: 'Make time for weekly reflection', date: '2027-01-17', status: 'Completed', category: 'Personal' },
  ] : [] };
}
export function readPlan(storage, user) {
  const raw = storage.getItem(`quarterpath.planner.${user.id}`);
  if (!raw) return initialPlan(user.demo);
  const plan = JSON.parse(raw);
  if (!plan || typeof plan.vision !== 'string' || !['tasks', 'goals', 'reviews'].every((key) => Array.isArray(plan[key])) || !plan.tasks.every((task) => task && typeof task.date === 'string' && typeof task.title === 'string')) throw new Error('Saved planner data could not be read. Your saved data has not been changed.');
  return plan;
}
