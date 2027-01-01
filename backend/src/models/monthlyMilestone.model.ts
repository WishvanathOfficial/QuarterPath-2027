import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const MonthlyMilestone = sequelize.define(
  'MonthlyMilestone',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    monthIndex: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, field: 'month_index' },
    text: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  },
  { tableName: 'monthly_milestones' },
);
