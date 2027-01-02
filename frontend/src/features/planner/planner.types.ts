export interface Task {
  id: string;
  title: string;
  date: string;
  category: string;
  goal: string;
  priority: string;
  status: string;
  completedOn: string;
  notes: string;
}

export interface Goal {
  id: string;
  q: number;
  title: string;
  category: string;
  target: string;
}

export interface QuarterPlan {
  theme: string;
  focus: string;
  months: string[];
}

export interface Review {
  key: string;
  type: string;
  date: string;
  wins: string;
  challenges: string;
  next: string;
  updatedAt?: string;
}

interface Totals {
  total: number;
  completed: number;
  outstanding: number;
  rate: number;
}
export interface Plan {
  dashboard?: { annual: Totals; quarters: Totals[] };
  version?: number;
  vision: string;
  quarters: Record<string, QuarterPlan>;
  goals: Goal[];
  reviews: Review[];
  tasks: Task[];
}

export type ReportPeriod = 'annual' | 'Q1' | 'Q2' | 'Q3' | 'Q4';
export interface ReportQuery {
  owner: string;
  version: number;
  period: ReportPeriod;
  asOf: string;
}
export interface ReportMetrics extends Totals {
  version: number;
  period: ReportPeriod;
  due: Totals;
  overdue: number;
  months: (Totals & { month: number; completedInMonth: number })[];
  categories: (Totals & { category: string })[];
  statuses: Record<'completed' | 'in_progress' | 'planned', number>;
}

export type ListQuery = {
  owner: string;
  version: number;
  kind: 'tasks' | 'goals' | 'reviews';
  period: number;
};
export type ListData = Pick<Plan, 'tasks' | 'goals' | 'reviews'>;
