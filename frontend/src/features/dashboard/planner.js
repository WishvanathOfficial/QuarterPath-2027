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
  if (!demo) return { vision: '', quarters: {}, goals: [], reviews: [], tasks: [] };
  const goals = [
    { id: 'g1', q: 1, title: 'Build the QuarterPath MVP', category: 'Career', target: 'A working React MVP by 31 March' },
    { id: 'g2', q: 1, title: 'Strengthen AI & full-stack skills', category: 'Learning', target: 'Complete one focused learning module each week' },
    { id: 'g3', q: 1, title: 'Build a consistent wellness routine', category: 'Health', target: 'Schedule manageable activity and rest each week' },
    { id: 'g4', q: 1, title: 'Make time for family & reflection', category: 'Family', target: 'Schedule weekly family time and reflection' },
  ];
  const seed = [
    [2, 'Draft the 2027 vision', 'g4', 'Completed'], [3, 'Outline planner requirements', 'g1', 'Completed'], [4, 'Review React component design', 'g2', 'Completed'], [5, 'Set a weekly activity plan', 'g3', 'Completed'], [6, 'Research planner workflows', 'g1', 'Completed'], [7, 'Design the quarter data model', 'g1', 'Completed'], [8, 'Study state management', 'g2', 'Completed'], [9, 'Family outing', 'g4', 'Completed'], [10, 'Take a reflective walk', 'g3', 'Completed'], [11, 'Draft daily calendar layout', 'g1', 'Completed'], [12, 'Read API design notes', 'g2', 'Completed'], [13, 'Plan the weekend', 'g4', 'Completed'], [14, 'Create reusable UI components', 'g1', 'Completed'], [15, 'Review January goals', 'g4', 'Completed'], [15, 'Create task schema', 'g1', 'Completed'], [16, 'Review MySQL indexes', 'g2', 'Completed'], [16, 'Evening walk', 'g3', 'Completed'], [17, 'Plan the upcoming week', 'g4', 'Completed'], [17, 'Draft reporting logic', 'g1', 'In progress'], [18, 'Design the dashboard structure', 'g1', 'Planned', 'High'], [18, 'Learn React state patterns', 'g2', 'In progress', 'High'], [18, '30-minute evening walk', 'g3', 'Completed', 'Low'], [18, 'Review family schedule', 'g4', 'Planned'], [18, 'Sketch calendar interactions', 'g1', 'Completed', 'High'], [19, 'Build the goal form', 'g1', 'Planned', 'High'], [20, 'Practice Node.js API design', 'g2', 'Planned'], [22, 'Weekly reflection', 'g4', 'Planned'], [25, 'Plan rest and activity for the week', 'g3', 'Planned'], [28, 'Prototype analytics chart', 'g1', 'Planned'], [4, 'Set up project routing', 'g1', 'Planned', 'High', 2], [12, 'Study MySQL transactions', 'g2', 'Planned', 'Medium', 2], [19, 'Test the daily board', 'g1', 'Planned', 'High', 2], [5, 'Create a release checklist', 'g1', 'Planned', 'Medium', 3], [15, 'Review milestones and priorities', 'g4', 'Planned', 'Medium', 3], [31, 'Complete the Q1 review', 'g4', 'Planned', 'High', 3],
  ];
  const tasks = seed.map(([day, title, goal, status, priority = 'Medium', month = 1], index) => ({
    id: `sample-${index + 1}`, title, goal, date: `2027-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, category: goals.find((item) => item.id === goal).category, status, priority, completedOn: status === 'Completed' ? `2027-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` : '', notes: '',
  }));
  return {
    vision: 'Build a more intentional year: advance my engineering career, grow my knowledge, and make time for health and family.',
    quarters: { 1: { theme: 'Foundation', focus: 'Establish better routines and create momentum for professional and personal growth.', months: ['Build the first planner prototype and set consistent routines.', 'Develop a working React application and strengthen core skills.', 'Review Q1 outcomes, refine habits and ship the MVP.'] } },
    goals, reviews: [], tasks,
  };
}
export function readPlan(storage, user) {
  const raw = storage.getItem(`quarterpath.planner.${user.id}`);
  if (!raw) return initialPlan(user.demo);
  const plan = JSON.parse(raw);
  if (!plan || typeof plan.vision !== 'string' || !['tasks', 'goals', 'reviews'].every((key) => Array.isArray(plan[key])) || !plan.tasks.every((task) => task && typeof task.date === 'string' && typeof task.title === 'string')) throw new Error('Saved planner data could not be read. Your saved data has not been changed.');
  return plan;
}
