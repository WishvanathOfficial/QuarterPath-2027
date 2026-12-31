import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const Quarter = sequelize.define(
  'Quarter',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    number: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false },
    theme: { type: DataTypes.STRING(120), allowNull: false },
    focus: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  },
  { tableName: 'quarters', indexes: [{ unique: true, fields: ['plan_id', 'number'] }] },
);
