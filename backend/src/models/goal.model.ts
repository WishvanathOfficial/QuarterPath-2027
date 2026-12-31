import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const Goal = sequelize.define(
  'Goal',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    title: { type: DataTypes.STRING(180), allowNull: false },
    lifeArea: { type: DataTypes.STRING(50), allowNull: false, field: 'life_area' },
    target: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  },
  { tableName: 'goals' },
);
