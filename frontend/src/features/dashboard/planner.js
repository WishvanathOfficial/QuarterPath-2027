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
export function yearlyStatistics(plan) {
  return statistics(plan.tasks.filter((task) => isPlannerDate(task.date)));
}
function normalizeCategory(category) {
  return category === 'Relationships' ? 'Other' : category;
}
function normalizeStoredCategories(plan) {
  return {
    ...plan,
    goals: plan.goals.map((goal) => ({ ...goal, category: normalizeCategory(goal.category) })),
    tasks: plan.tasks.map((task) => ({ ...task, category: normalizeCategory(task.category) })),
  };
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
  return normalizeStoredCategories(plan);
}

export function normalizeImportedPlan(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('The backup must contain a planner object.');
  if (typeof value.vision !== 'string' || !Array.isArray(value.tasks) || !Array.isArray(value.goals)) throw new Error('The backup is missing required planner data.');
  const quarters = value.quarters ?? {};
  if (!quarters || typeof quarters !== 'object' || Array.isArray(quarters)) throw new Error('Quarter plans must be an object.');
  const normalizedQuarters = {};
  for (const [key, plan] of Object.entries(quarters)) {
    if (!/^[1-4]$/.test(key) || !plan || typeof plan.theme !== 'string' || typeof plan.focus !== 'string' || !Array.isArray(plan.months) || plan.months.length !== 3 || !plan.months.every((month) => typeof month === 'string')) {
      throw new Error('A quarter plan contains invalid theme, focus, or milestone data.');
    }
    normalizedQuarters[key] = { ...plan };
  }
  const goalIds = new Set();
  for (const goal of value.goals) {
    if (!goal || typeof goal.id !== 'string' || !goal.id || goalIds.has(goal.id) || !Number.isInteger(goal.q) || goal.q < 1 || goal.q > 4 || typeof goal.title !== 'string' || typeof goal.category !== 'string' || typeof (goal.target ?? '') !== 'string') {
      throw new Error('A goal contains invalid or duplicate data.');
    }
    goalIds.add(goal.id);
  }
  const taskIds = new Set();
  const tasks = value.tasks.map((task) => {
    if (!task || typeof task.id !== 'string' || !task.id || taskIds.has(task.id) || typeof task.title !== 'string' || !isPlannerDate(task.date)) {
      throw new Error('A task contains invalid or duplicate identity, title, or scheduled date data.');
    }
    if (task.status && !['Planned', 'In progress', 'Completed'].includes(task.status)) throw new Error(`Task "${task.title}" has an unsupported status.`);
    if (task.completedOn && !isPlannerDate(task.completedOn)) throw new Error(`Task "${task.title}" has an invalid completion date.`);
    taskIds.add(task.id);
    return {
      ...task,
      category: normalizeCategory(typeof task.category === 'string' ? task.category : 'Personal'),
      goal: typeof task.goal === 'string' ? task.goal : '',
      priority: ['Low', 'Medium', 'High'].includes(task.priority) ? task.priority : 'Medium',
      status: task.status || 'Planned',
      completedOn: task.completedOn || '',
      notes: typeof task.notes === 'string' ? task.notes : '',
    };
  });
  const reviews = normalizeReviews(value.reviews);
  return { ...value, quarters: normalizedQuarters, goals: value.goals.map((goal) => ({ ...goal, category: normalizeCategory(goal.category), target: goal.target || '' })), tasks, reviews };
}

function isPlannerDate(value) {
  if (!/^2027-\d{2}-\d{2}$/.test(value || '')) return false;
  const date = new Date(`${value}T00:00:00`);
  return date.getFullYear() === 2027 && date.getMonth() + 1 === Number(value.slice(5, 7)) && date.getDate() === Number(value.slice(8, 10));
}

function startOfWeek(value) {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function normalizeReviews(reviews) {
  if (Array.isArray(reviews)) {
    const keys = new Set();
    return reviews.map((review) => {
      if (!review || !['weekly', 'monthly', 'quarterly', 'annual'].includes(review.type) || !isPlannerDate(review.date) || typeof review.key !== 'string' || keys.has(review.key)) {
        throw new Error('A saved review contains invalid or duplicate data.');
      }
      const expectedKey = review.type === 'weekly'
        ? `weekly:${startOfWeek(review.date)}`
        : review.type === 'monthly'
          ? `monthly:${review.date.slice(0, 7)}`
          : review.type === 'quarterly'
            ? `quarterly:Q${Math.ceil(Number(review.date.slice(5, 7)) / 3)}`
            : 'annual:2027';
      if (review.key !== expectedKey) throw new Error('A saved review key does not match its period.');
      if (![review.wins, review.challenges, review.next].every((field) => typeof (field ?? '') === 'string')) throw new Error('A saved review contains invalid reflection text.');
      keys.add(review.key);
      return { ...review, wins: review.wins || '', challenges: review.challenges || '', next: review.next || '' };
    });
  }
  if (!reviews || typeof reviews !== 'object') throw new Error('Saved reviews must be an array or an object.');
  return Object.entries(reviews).map(([key, review]) => {
    const match = /^(weekly|monthly|quarterly|annual):(.+)$/.exec(key);
    if (!match || !review || typeof review !== 'object') throw new Error('A saved review has an invalid period key.');
    const [, type, period] = match;
    let date;
    if (type === 'weekly') date = isPlannerDate(period) ? period : '2027-01-01';
    else if (type === 'monthly') date = /^2027-(0[1-9]|1[0-2])$/.test(period) ? `${period}-01` : '';
    else if (type === 'quarterly') date = /^Q[1-4]$/.test(period) ? `2027-${String((Number(period[1]) - 1) * 3 + 1).padStart(2, '0')}-01` : '';
    else date = period === '2027' ? '2027-01-01' : '';
    if (!date || ![review.wins, review.challenges, review.next].every((field) => typeof (field ?? '') === 'string')) throw new Error('A saved review contains invalid period or reflection data.');
    return { key, type, date, wins: review.wins || '', challenges: review.challenges || '', next: review.next || '', updatedAt: '' };
  });
}
