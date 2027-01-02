export function reviewPeriod(type: 'weekly' | 'monthly' | 'quarterly' | 'annual', date: string) {
  const quarter = Math.ceil(Number(date.slice(5, 7)) / 3);
  const monday = new Date(date + 'T00:00:00Z');
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const periodStart = {
    weekly: monday.toISOString().slice(0, 10),
    monthly: date.slice(0, 7) + '-01',
    quarterly: '2027-' + String(quarter * 3 - 2).padStart(2, '0') + '-01',
    annual: '2027-01-01',
  }[type];
  const periodKey =
    type +
    ':' +
    { weekly: periodStart, monthly: date.slice(0, 7), quarterly: 'Q' + quarter, annual: '2027' }[
      type
    ];
  return { periodStart, periodKey };
}

type StatTask = {
  scheduledDate: string;
  completedOn: string | null;
  status: string;
  category: string;
  goalId: string | null;
};
export function statistics(tasks: StatTask[]) {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === 'completed').length;
  return {
    total,
    completed,
    outstanding: total - completed,
    rate: total ? Math.round((completed / total) * 100) : 0,
  };
}
export function dashboard(tasks: StatTask[]) {
  return {
    annual: statistics(tasks),
    quarters: [1, 2, 3, 4].map((q) =>
      statistics(tasks.filter((t) => Math.ceil(Number(t.scheduledDate.slice(5, 7)) / 3) === q)),
    ),
  };
}
