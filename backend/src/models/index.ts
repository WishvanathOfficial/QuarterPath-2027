import { User } from './user.model.js';
import { Plan } from './plan.model.js';
import { Quarter } from './quarter.model.js';
import { Goal } from './goal.model.js';
import { Task } from './task.model.js';
import { Review } from './review.model.js';
import { MonthlyMilestone } from './monthlyMilestone.model.js';
import { RefreshSession } from './refreshSession.model.js';

User.hasMany(Plan, {
  foreignKey: { name: 'userId', field: 'user_id', allowNull: false },
  onDelete: 'CASCADE',
});
User.hasMany(RefreshSession, {
  foreignKey: { name: 'userId', field: 'user_id', allowNull: false },
  onDelete: 'CASCADE',
});
RefreshSession.belongsTo(User, {
  foreignKey: { name: 'userId', field: 'user_id', allowNull: false },
});
Plan.belongsTo(User, { foreignKey: { name: 'userId', field: 'user_id', allowNull: false } });
Plan.hasMany(Quarter, {
  foreignKey: { name: 'planId', field: 'plan_id', allowNull: false },
  onDelete: 'CASCADE',
});
Quarter.belongsTo(Plan, { foreignKey: { name: 'planId', field: 'plan_id', allowNull: false } });
Quarter.hasMany(MonthlyMilestone, {
  foreignKey: { name: 'quarterId', field: 'quarter_id', allowNull: false },
  onDelete: 'CASCADE',
});
MonthlyMilestone.belongsTo(Quarter, {
  foreignKey: { name: 'quarterId', field: 'quarter_id', allowNull: false },
});
Quarter.hasMany(Goal, {
  foreignKey: { name: 'quarterId', field: 'quarter_id', allowNull: false },
  onDelete: 'CASCADE',
});
Goal.belongsTo(Quarter, {
  foreignKey: { name: 'quarterId', field: 'quarter_id', allowNull: false },
});
Plan.hasMany(Task, {
  foreignKey: { name: 'planId', field: 'plan_id', allowNull: false },
  onDelete: 'CASCADE',
});
Task.belongsTo(Plan, { foreignKey: { name: 'planId', field: 'plan_id', allowNull: false } });
Goal.hasMany(Task, {
  foreignKey: { name: 'goalId', field: 'goal_id', allowNull: true },
  onDelete: 'SET NULL',
});
Task.belongsTo(Goal, { foreignKey: { name: 'goalId', field: 'goal_id', allowNull: true } });
Plan.hasMany(Review, {
  foreignKey: { name: 'planId', field: 'plan_id', allowNull: false },
  onDelete: 'CASCADE',
});
Review.belongsTo(Plan, { foreignKey: { name: 'planId', field: 'plan_id', allowNull: false } });

export { User, Plan, Quarter, Goal, Task, Review, MonthlyMilestone, RefreshSession };
