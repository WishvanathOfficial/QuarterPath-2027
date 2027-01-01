import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const Task = sequelize.define(
  'Task',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    title: { type: DataTypes.STRING(220), allowNull: false },
    category: { type: DataTypes.STRING(50), allowNull: false, defaultValue: 'Personal' },
    scheduledDate: { type: DataTypes.DATEONLY, allowNull: false, field: 'scheduled_date' },
    priority: {
      type: DataTypes.ENUM('low', 'medium', 'high'),
      allowNull: false,
      defaultValue: 'medium',
    },
    status: {
      type: DataTypes.ENUM('planned', 'in_progress', 'completed'),
      allowNull: false,
      defaultValue: 'planned',
    },
    completedAt: { type: DataTypes.DATE, allowNull: true, field: 'completed_at' },
    completedOn: { type: DataTypes.DATEONLY, allowNull: true, field: 'completed_on' },
    notes: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  },
  { tableName: 'tasks' },
);
