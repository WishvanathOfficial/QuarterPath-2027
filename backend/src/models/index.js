import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const User = sequelize.define('User', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING(80), allowNull: false },
  email: { type: DataTypes.STRING(254), allowNull: false, unique: true },
  passwordHash: { type: DataTypes.STRING, allowNull: false, field: 'password_hash' },
}, { tableName: 'users' });

export const Plan = sequelize.define('Plan', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  year: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  vision: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
}, { tableName: 'plans', indexes: [{ unique: true, fields: ['user_id', 'year'] }] });

export const Quarter = sequelize.define('Quarter', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  number: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false },
  theme: { type: DataTypes.STRING(120), allowNull: false },
  focus: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
}, { tableName: 'quarters', indexes: [{ unique: true, fields: ['plan_id', 'number'] }] });

export const Goal = sequelize.define('Goal', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  title: { type: DataTypes.STRING(180), allowNull: false },
  lifeArea: { type: DataTypes.STRING(50), allowNull: false, field: 'life_area' },
  target: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
}, { tableName: 'goals' });

export const Task = sequelize.define('Task', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  title: { type: DataTypes.STRING(220), allowNull: false },
  scheduledDate: { type: DataTypes.DATEONLY, allowNull: false, field: 'scheduled_date' },
  priority: { type: DataTypes.ENUM('low', 'medium', 'high'), allowNull: false, defaultValue: 'medium' },
  status: { type: DataTypes.ENUM('planned', 'in_progress', 'completed'), allowNull: false, defaultValue: 'planned' },
  completedAt: { type: DataTypes.DATE, allowNull: true, field: 'completed_at' },
  notes: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
}, { tableName: 'tasks' });

export const Review = sequelize.define('Review', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  type: { type: DataTypes.ENUM('weekly', 'monthly', 'quarterly', 'annual'), allowNull: false },
  periodStart: { type: DataTypes.DATEONLY, allowNull: false, field: 'period_start' },
  wins: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  challenges: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  nextSteps: { type: DataTypes.TEXT, allowNull: false, defaultValue: '', field: 'next_steps' },
}, { tableName: 'reviews', indexes: [{ unique: true, fields: ['plan_id', 'type', 'period_start'] }] });

User.hasMany(Plan, { foreignKey: { name: 'userId', field: 'user_id', allowNull: false }, onDelete: 'CASCADE' });
Plan.belongsTo(User, { foreignKey: { name: 'userId', field: 'user_id', allowNull: false } });
Plan.hasMany(Quarter, { foreignKey: { name: 'planId', field: 'plan_id', allowNull: false }, onDelete: 'CASCADE' });
Quarter.belongsTo(Plan, { foreignKey: { name: 'planId', field: 'plan_id', allowNull: false } });
Quarter.hasMany(Goal, { foreignKey: { name: 'quarterId', field: 'quarter_id', allowNull: false }, onDelete: 'CASCADE' });
Goal.belongsTo(Quarter, { foreignKey: { name: 'quarterId', field: 'quarter_id', allowNull: false } });
Plan.hasMany(Task, { foreignKey: { name: 'planId', field: 'plan_id', allowNull: false }, onDelete: 'CASCADE' });
Task.belongsTo(Plan, { foreignKey: { name: 'planId', field: 'plan_id', allowNull: false } });
Goal.hasMany(Task, { foreignKey: { name: 'goalId', field: 'goal_id', allowNull: true }, onDelete: 'SET NULL' });
Task.belongsTo(Goal, { foreignKey: { name: 'goalId', field: 'goal_id', allowNull: true } });
Plan.hasMany(Review, { foreignKey: { name: 'planId', field: 'plan_id', allowNull: false }, onDelete: 'CASCADE' });
Review.belongsTo(Plan, { foreignKey: { name: 'planId', field: 'plan_id', allowNull: false } });
