import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const Review = sequelize.define(
  'Review',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    type: { type: DataTypes.ENUM('weekly', 'monthly', 'quarterly', 'annual'), allowNull: false },
    periodStart: { type: DataTypes.DATEONLY, allowNull: false, field: 'period_start' },
    wins: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    challenges: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    nextSteps: { type: DataTypes.TEXT, allowNull: false, defaultValue: '', field: 'next_steps' },
  },
  {
    tableName: 'reviews',
    indexes: [{ unique: true, fields: ['plan_id', 'type', 'period_start'] }],
  },
);
