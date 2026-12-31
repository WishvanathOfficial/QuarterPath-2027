import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const Plan = sequelize.define(
  'Plan',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    year: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    vision: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  },
  { tableName: 'plans', indexes: [{ unique: true, fields: ['user_id', 'year'] }] },
);
